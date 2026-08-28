import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { normalizeEmail } from "../utils/normalizeEmail.util.js";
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
    Number(process.env.OTP_LENGTH) || 4;

const OTP_EXPIRY_MINUTES =
    Number(process.env.OTP_EXPIRY_MINUTES) || 5;

const OTP_RESEND_COOLDOWN_SECONDS =
    Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 30;

const OTP_MAX_ATTEMPTS =
    Number(process.env.OTP_MAX_ATTEMPTS) || 5;

const getOtpExpiry = () =>
    new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

/**
 * Throws a 429 if the last OTP for this reset request was sent
 * less than OTP_RESEND_COOLDOWN_SECONDS ago.
 */
const assertResendCooldownElapsed = (passwordReset) => {
    if (!passwordReset?.lastOtpSentAt) {
        return;
    }

    const elapsedMs =
        Date.now() - passwordReset.lastOtpSentAt.getTime();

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

    if (passwordReset.otpAttempts >= OTP_MAX_ATTEMPTS) {
        await deletePasswordReset(passwordReset._id);

        throw new ApiError(
            400,
            "Too many incorrect attempts. Please request a new OTP."
        );
    }

    const isOtpValid = await compareOtp(otp, passwordReset.otpHash);

    if (!isOtpValid) {
        const updated = await incrementPasswordResetOtpAttempts(
            passwordReset._id
        );

        if (updated.otpAttempts >= OTP_MAX_ATTEMPTS) {
            await deletePasswordReset(passwordReset._id);

            throw new ApiError(
                400,
                "Too many incorrect attempts. Please request a new OTP."
            );
        }

        throw new ApiError(
            400,
            `Invalid OTP. ${
                OTP_MAX_ATTEMPTS - updated.otpAttempts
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

    if (!user) {
        throw new ApiError(
            404,
            "No account found with this email"
        );
    }

    const existingReset = await findPasswordResetByEmail(email);

    if (existingReset) {
        assertResendCooldownElapsed(existingReset);
    }

    const otp = generateOtp(OTP_LENGTH);
    const otpHash = await hashOtp(otp);

    await upsertPasswordReset({
        email,
        otpHash,
        otpExpiresAt: getOtpExpiry(),
    });

    await sendPasswordResetOtpEmail(email, otp);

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

    await sendPasswordResetOtpEmail(email, otp);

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

    const otp = req.body.otp?.trim();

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

    const otp = req.body.otp?.trim();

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
