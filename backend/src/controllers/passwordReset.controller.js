import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { normalizeEmail } from "../utils/normalizeEmail.util.js";
import { text } from "../utils/text.util.js";
import { validateResetPasswordInput } from "../utils/validateResetPasswordInput.util.js";
import { generateOtp, hashOtp, compareOtp } from "../utils/otp.util.js";
import { sendPasswordResetOtpEmail } from "../utils/mailer.util.js";

import {
    findPasswordResetByEmail,
    upsertPasswordReset,
    refreshPasswordResetOtp,
    incrementPasswordResetOtpAttempts,
    markPasswordResetOtpVerified,
    deletePasswordReset,
} from "../repository/passwordReset.repository.js";

import {
    findUserByEmail,
    updateUserPassword,
} from "../repository/user.repository.js";

const OTP_LENGTH =
    Number(process.env.OTP_LENGTH) || 6;

const OTP_EXPIRY_MINUTES =
    Number(process.env.OTP_EXPIRY_MINUTES) || 5;

const OTP_RESEND_COOLDOWN_SECONDS =
    Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 30;

const OTP_MAX_ATTEMPTS =
    Number(process.env.OTP_MAX_ATTEMPTS) || 5;

const getOtpExpiry = () =>
    new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

/* One message for both the "account exists" and "account does not exist"
   branches of initiate, so the response cannot be used to enumerate
   registered addresses. Worded so it is honest in either case. */
const UNIFORM_INITIATE_MESSAGE =
    `If an account exists for this address, an OTP has been sent. It expires in ${OTP_EXPIRY_MINUTES} minutes.`;

/**
 * Throws a 429 if the last OTP for this reset request was sent
 * less than OTP_RESEND_COOLDOWN_SECONDS ago.
 */
const resendCooldownRemaining = (passwordReset) => {
    if (!passwordReset?.lastOtpSentAt) {
        return 0;
    }

    const elapsedMs =
        Date.now() - passwordReset.lastOtpSentAt.getTime();

    return Math.max(
        0,
        Math.ceil(
            (OTP_RESEND_COOLDOWN_SECONDS * 1000 - elapsedMs) / 1000
        )
    );
};

/* Predicate form, for callers that must not reveal WHY they stopped.
   initiate uses this so its cooldown branch stays indistinguishable
   from its "no such account" branch. */
const hasResendCooldownElapsed = (passwordReset) =>
    resendCooldownRemaining(passwordReset) === 0;

const assertResendCooldownElapsed = (passwordReset) => {
    const remainingSeconds = resendCooldownRemaining(passwordReset);

    if (remainingSeconds > 0) {
        throw new ApiError(
            429,
            `Please wait ${remainingSeconds}s before requesting another OTP`
        );
    }
};

/**
 * Runs the shared expiry / attempt-limit / correctness checks
 * against a reset record. Deletes the record and throws when the
 * attempt can no longer succeed, so both the verify step and the
 * final reset step behave identically.
 */
const assertOtpValid = async (passwordReset, otp) => {
    if (passwordReset.otpExpiresAt.getTime() < Date.now()) {
        await deletePasswordReset(passwordReset._id);

        throw new ApiError(
            400,
            "OTP has expired. Please request a new one."
        );
    }

    /*
     * Claim an attempt slot BEFORE comparing anything.
     *
     * This used to gate on `passwordReset.otpAttempts`, read from a
     * document fetched by the caller in an earlier round-trip. $inc is
     * atomic, but a check against a stale snapshot is not: every
     * concurrent request read otpAttempts as 0, every one passed the
     * gate, and every one got a free guess. The limit only ever bound
     * SEQUENTIAL attempts, so a single burst of concurrent requests
     * could walk the whole keyspace - account takeover on any known
     * address.
     *
     * Incrementing first and gating on the value the database hands
     * back closes that window: concurrent callers receive 1, 2, 3, ...
     * from their own atomic increment, never all the same number.
     */
    const claimed = await incrementPasswordResetOtpAttempts(
        passwordReset._id
    );

    if (!claimed || claimed.otpAttempts > OTP_MAX_ATTEMPTS) {
        await deletePasswordReset(passwordReset._id);

        throw new ApiError(
            400,
            "Too many incorrect attempts. Please request a new OTP."
        );
    }

    const isOtpValid = await compareOtp(otp, passwordReset.otpHash);

    if (!isOtpValid) {
        if (claimed.otpAttempts >= OTP_MAX_ATTEMPTS) {
            await deletePasswordReset(passwordReset._id);

            throw new ApiError(
                400,
                "Too many incorrect attempts. Please request a new OTP."
            );
        }

        throw new ApiError(
            400,
            `Invalid OTP. ${
                OTP_MAX_ATTEMPTS - claimed.otpAttempts
            } attempt(s) remaining.`
        );
    }
};

/**
 * POST /api/auth/forgot-password/initiate
 * Emails a fresh OTP to a registered account.
 */
const initiatePasswordReset = asyncHandler(async (req, res) => {
    const email = req.body.email
        ? normalizeEmail(req.body.email)
        : null;

    if (!email) {
        throw new ApiError(400, "Email is required");
    }

    const user = await findUserByEmail(email);

    /* Answer identically whether or not the address is registered.
       Returning 404 here turned this endpoint into an oracle for "does
       this person have an account?", which is exactly what the login
       endpoint already avoids by giving one message for both a wrong
       email and a wrong password. Bailing out early also keeps us from
       sending mail to an address that never signed up. */
    if (!user) {
        return res.status(200).json(
            new ApiResponse(
                200,
                { email },
                UNIFORM_INITIATE_MESSAGE
            )
        );
    }

    const existingReset = await findPasswordResetByEmail(email);

    /*
     * The cooldown is honoured SILENTLY here - it returns the same 200 as
     * every other branch instead of throwing a 429.
     *
     * Throwing re-opened the enumeration oracle this endpoint was
     * supposed to close, just one request later: a registered address
     * hit the cooldown and answered 429, an unregistered one always
     * answered 200, so two requests 30 seconds apart still told an
     * attacker whether an account existed. Uniform on the first request
     * is not uniform if the second one branches.
     *
     * Suppressing rather than reporting it costs the caller nothing:
     * the response never claimed mail had definitely been sent, so
     * "request again too quickly and we quietly don't re-send" is
     * already what the wording promises. /forgot-password/resend-otp
     * still reports its cooldown properly, and that is the endpoint a
     * UI countdown should be driven from - it only ever discloses an
     * in-progress reset, never account existence.
     */
    if (existingReset && !hasResendCooldownElapsed(existingReset)) {
        return res.status(200).json(
            new ApiResponse(
                200,
                { email },
                UNIFORM_INITIATE_MESSAGE
            )
        );
    }

    const otp = generateOtp(OTP_LENGTH);
    const otpHash = await hashOtp(otp);

    await upsertPasswordReset({
        email,
        otpHash,
        otpExpiresAt: getOtpExpiry(),
    });

    /*
     * The send is caught so a mail failure CANNOT change the shape of
     * this response.
     *
     * Every other branch here was made to answer an identical 200
     * precisely so the endpoint cannot be used to test whether an
     * address is registered - and an unguarded throw undid all of it in
     * one request: the registered branch reached the mailer and 500'd,
     * the unregistered branch had already returned 200. mailer.util.js
     * throws whenever no transport is configured or the provider
     * rejects the call, so this is not hypothetical - it is the state
     * the system enters the moment the provider is down, throttled, or
     * the free-tier quota runs out mid-event, which is also exactly when
     * someone is most likely to be probing.
     *
     * The operator still sees the real failure in the logs; the caller
     * sees the same sentence either way, which is already what the
     * wording promises.
     */
    try {
        await sendPasswordResetOtpEmail(email, otp);
    } catch (error) {
        console.error(
            "Failed to send password reset OTP email:",
            error.message
        );
    }

    return res.status(200).json(
        new ApiResponse(
            200,
            { email },
            UNIFORM_INITIATE_MESSAGE
        )
    );
});

/**
 * POST /api/auth/forgot-password/resend-otp
 * Regenerates the OTP for an in-progress reset request.
 */
const resendPasswordResetOtp = asyncHandler(async (req, res) => {
    const email = req.body.email
        ? normalizeEmail(req.body.email)
        : null;

    if (!email) {
        throw new ApiError(400, "Email is required");
    }

    const passwordReset = await findPasswordResetByEmail(email);

    if (!passwordReset) {
        throw new ApiError(
            404,
            "No password reset request found for this email. Please start again."
        );
    }

    assertResendCooldownElapsed(passwordReset);

    const otp = generateOtp(OTP_LENGTH);
    const otpHash = await hashOtp(otp);

    await refreshPasswordResetOtp(passwordReset._id, {
        otpHash,
        otpExpiresAt: getOtpExpiry(),
    });

    /*
     * Caught so a mail outage is reported as a mail outage, not as an
     * opaque 500 from an unhandled throw.
     *
     * This endpoint already discloses whether the record exists (it 404s
     * above), so unlike initiate there is nothing to keep uniform here -
     * which means the honest answer is the better one. A silent 200
     * would leave the user waiting for a message that is never coming.
     */
    try {
        await sendPasswordResetOtpEmail(email, otp);
    } catch (error) {
        console.error(
            "Failed to resend password reset OTP email:",
            error.message
        );

        throw new ApiError(
            503,
            "Could not send the email just now. Please try again in a few minutes, or contact the organisers if it keeps happening."
        );
    }

    return res.status(200).json(
        new ApiResponse(
            200,
            { email },
            "A new OTP has been sent to your email."
        )
    );
});

/**
 * POST /api/auth/forgot-password/verify-otp
 *
 * Checks the OTP so the UI can move on to the new-password step.
 * The OTP is intentionally NOT consumed here - the reset endpoint
 * verifies it again, so knowing an email alone is never enough to
 * change a password.
 */
const verifyPasswordResetOtp = asyncHandler(async (req, res) => {
    const email = req.body.email
        ? normalizeEmail(req.body.email)
        : null;

    const otp = text(req.body.otp);

    if (!email || !otp) {
        throw new ApiError(400, "Email and OTP are required");
    }

    const passwordReset = await findPasswordResetByEmail(email);

    if (!passwordReset) {
        throw new ApiError(
            404,
            "No password reset request found for this email. Please start again."
        );
    }

    await assertOtpValid(passwordReset, otp);

    await markPasswordResetOtpVerified(passwordReset._id);

    return res.status(200).json(
        new ApiResponse(
            200,
            { email },
            "OTP verified. You can now set a new password."
        )
    );
});

/**
 * POST /api/auth/forgot-password/reset
 * Re-verifies the OTP and replaces the account password.
 */
const resetPassword = asyncHandler(async (req, res) => {
    const email = req.body.email
        ? normalizeEmail(req.body.email)
        : null;

    const otp = text(req.body.otp);

    if (!email || !otp) {
        throw new ApiError(400, "Email and OTP are required");
    }

    const errors = validateResetPasswordInput(req.body);

    if (errors.length > 0) {
        throw new ApiError(400, errors[0], errors);
    }

    const passwordReset = await findPasswordResetByEmail(email);

    if (!passwordReset) {
        throw new ApiError(
            404,
            "No password reset request found for this email. Please start again."
        );
    }

    await assertOtpValid(passwordReset, otp);

    const user = await findUserByEmail(email);

    if (!user) {
        await deletePasswordReset(passwordReset._id);

        throw new ApiError(
            404,
            "No account found with this email"
        );
    }

    await updateUserPassword(user._id, req.body.password);

    // Single-use: the OTP cannot be replayed after a successful
    // reset.
    await deletePasswordReset(passwordReset._id);

    return res.status(200).json(
        new ApiResponse(
            200,
            { email },
            "Password reset successful. You can now log in with your new password."
        )
    );
});

export {
    initiatePasswordReset,
    resendPasswordResetOtp,
    verifyPasswordResetOtp,
    resetPassword,
};
