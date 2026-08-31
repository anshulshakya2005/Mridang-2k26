import bcrypt from "bcrypt";

import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { normalizeEmail } from "../utils/normalizeEmail.util.js";
import { text } from "../utils/text.util.js";
import { validateSignupInput } from "../utils/validateSignupInput.util.js";
import { generateOtp, hashOtp, compareOtp } from "../utils/otp.util.js";
import { sendOtpEmail } from "../utils/mailer.util.js";

import {
    findPendingByEmail,
    upsertPendingSignup,
    refreshPendingOtp,
    incrementOtpAttempts,
    deletePendingSignup,
} from "../repository/pendingSignup.repository.js";

import {
    createUser,
    findUserByEmail,
    findUserByCollegeAndRollNo,
} from "../repository/user.repository.js";

const DUPLICATE_KEY_ERROR_CODE = 11000;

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

/**
 * Throws a 429 if the last OTP for this pending signup was
 * sent less than OTP_RESEND_COOLDOWN_SECONDS ago.
 */
const assertResendCooldownElapsed = (pendingSignup) => {
    if (!pendingSignup?.lastOtpSentAt) {
        return;
    }

    const elapsedMs =
        Date.now() - pendingSignup.lastOtpSentAt.getTime();

    const remainingSeconds = Math.ceil(
        (OTP_RESEND_COOLDOWN_SECONDS * 1000 - elapsedMs) / 1000
    );

    if (remainingSeconds > 0) {
        throw new ApiError(
            429,
            `Please wait ${remainingSeconds}s before requesting another OTP`
        );
    }
};

/**
 * POST /api/auth/signup/initiate
 * Validates the signup form, stages the data (with an already
 * hashed password) in PendingSignup, and emails a fresh OTP.
 */
const initiateSignup = asyncHandler(async (req, res) => {
    const errors = validateSignupInput(req.body);

    if (errors.length > 0) {
        throw new ApiError(400, errors[0], errors);
    }

    const fullName = text(req.body.fullName);
    const rollNo = text(req.body.rollNo);
    const college = text(req.body.college);
    const email = normalizeEmail(req.body.email);
    const phone = text(req.body.phone);
    const password = req.body.password;

    const existingUser = await findUserByEmail(email);

    if (existingUser) {
        throw new ApiError(
            409,
            "An account with this email already exists"
        );
    }

    const existingRollNo = await findUserByCollegeAndRollNo(
        college,
        rollNo
    );

    if (existingRollNo) {
        throw new ApiError(
            409,
            "An account with this roll no. already exists for this college"
        );
    }

    const existingPending = await findPendingByEmail(email);

    if (existingPending) {
        assertResendCooldownElapsed(existingPending);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const otp = generateOtp(OTP_LENGTH);
    const otpHash = await hashOtp(otp);

    await upsertPendingSignup({
        fullName,
        rollNo,
        college,
        email,
        phone,
        passwordHash,
        otpHash,
        otpExpiresAt: getOtpExpiry(),
    });

    /*
     * Caught so a mail outage is reported as a mail outage, not as an
     * opaque 500 from an unhandled throw.
     *
     * Unlike forgot-password/initiate there is no uniformity to protect
     * here - signup already tells the caller outright when an email or
     * roll number is taken (the 409s above), so the honest answer is
     * also the safe one. A silent 200 would just leave someone waiting
     * for a code that is never coming.
     */
    try {
        await sendOtpEmail(email, otp);
    } catch (error) {
        console.error(
            "Failed to send signup OTP email:",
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
            "OTP sent to your email. It expires in " +
                OTP_EXPIRY_MINUTES +
                " minutes."
        )
    );
});

/**
 * POST /api/auth/signup/resend-otp
 * Regenerates the OTP for an existing pending signup.
 */
const resendSignupOtp = asyncHandler(async (req, res) => {
    const email = req.body.email
        ? normalizeEmail(req.body.email)
        : null;

    if (!email) {
        throw new ApiError(400, "Email is required");
    }

    const pendingSignup = await findPendingByEmail(email);

    if (!pendingSignup) {
        throw new ApiError(
            404,
            "No pending signup found for this email. Please sign up again."
        );
    }

    assertResendCooldownElapsed(pendingSignup);

    const otp = generateOtp(OTP_LENGTH);
    const otpHash = await hashOtp(otp);

    await refreshPendingOtp(pendingSignup._id, {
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
        await sendOtpEmail(email, otp);
    } catch (error) {
        console.error(
            "Failed to resend signup OTP email:",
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
 * POST /api/auth/signup/verify
 * Verifies the OTP and, on success, creates the permanent
 * User record from the staged pending signup data.
 */
const verifySignupOtp = asyncHandler(async (req, res) => {
    const email = req.body.email
        ? normalizeEmail(req.body.email)
        : null;

    const otp = text(req.body.otp);

    if (!email || !otp) {
        throw new ApiError(400, "Email and OTP are required");
    }

    const pendingSignup = await findPendingByEmail(email);

    if (!pendingSignup) {
        throw new ApiError(
            404,
            "No pending signup found for this email. Please sign up again."
        );
    }

    if (pendingSignup.otpExpiresAt.getTime() < Date.now()) {
        await deletePendingSignup(pendingSignup._id);

        throw new ApiError(
            400,
            "OTP has expired. Please sign up again."
        );
    }

    /*
     * Claim an attempt slot BEFORE comparing anything - same fix, and
     * same reasoning, as assertOtpValid in passwordReset.controller.js.
     *
     * Gating on the caller's document snapshot let every concurrent
     * request see otpAttempts as 0 and take a free guess, so the limit
     * bound sequential attempts only. Incrementing first and reading the
     * returned value means each concurrent caller gets its own distinct
     * count from its own atomic increment.
     */
    const claimedPending = await incrementOtpAttempts(
        pendingSignup._id
    );

    if (
        !claimedPending ||
        claimedPending.otpAttempts > OTP_MAX_ATTEMPTS
    ) {
        await deletePendingSignup(pendingSignup._id);

        throw new ApiError(
            400,
            "Too many incorrect attempts. Please sign up again."
        );
    }

    const isOtpValid = await compareOtp(otp, pendingSignup.otpHash);

    if (!isOtpValid) {
        if (claimedPending.otpAttempts >= OTP_MAX_ATTEMPTS) {
            await deletePendingSignup(pendingSignup._id);

            throw new ApiError(
                400,
                "Too many incorrect attempts. Please sign up again."
            );
        }

        throw new ApiError(
            400,
            `Invalid OTP. ${
                OTP_MAX_ATTEMPTS - claimedPending.otpAttempts
            } attempt(s) remaining.`
        );
    }

    // Guard against a race where the account was created by
    // another request between initiate and verify.
    const existingUser = await findUserByEmail(email);

    if (existingUser) {
        await deletePendingSignup(pendingSignup._id);

        throw new ApiError(
            409,
            "An account with this email already exists"
        );
    }

    let user;

    try {
        user = await createUser({
            fullName: pendingSignup.fullName,
            rollNo: pendingSignup.rollNo,
            college: pendingSignup.college,
            email: pendingSignup.email,
            phone: pendingSignup.phone,
            passwordHash: pendingSignup.passwordHash,
        });
    } catch (error) {
        /* The check above narrows this window but cannot close it: two
           concurrent verifies both see no user and both insert. The
           unique indexes are the real guarantee - this branch just turns
           the losing request's duplicate-key error into the honest 409
           instead of letting it surface as a generic 500. Same pattern
           as eventRegistration and the order controllers.

           TWO unique indexes can fire here and they need different
           messages: email (user.model.js) and the case-insensitive
           { college, rollNo } pair. keyPattern says which one actually
           collided - reporting "email already exists" for a duplicated
           roll number would send the user off to change the wrong
           field. Same keyPattern branching the order controllers use. */
        if (error?.code === DUPLICATE_KEY_ERROR_CODE) {
            await deletePendingSignup(pendingSignup._id);

            const collidedOnRollNo = Boolean(
                error?.keyPattern?.rollNo ||
                    error?.keyPattern?.college
            );

            throw new ApiError(
                409,
                collidedOnRollNo
                    ? "An account with this roll no. already exists for this college"
                    : "An account with this email already exists"
            );
        }

        throw error;
    }

    await deletePendingSignup(pendingSignup._id);

    return res.status(201).json(
        new ApiResponse(
            201,
            {
                id: user._id,
                name: user.name,
                email: user.email,
                rollNo: user.rollNo,
                college: user.college,
            },
            "Signup successful"
        )
    );
});

export {
    initiateSignup,
    resendSignupOtp,
    verifySignupOtp,
};
