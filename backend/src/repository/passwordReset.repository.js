import { PasswordReset } from "../models/passwordReset.model.js";

const findPasswordResetByEmail = async (email) => {
    return PasswordReset.findOne({ email });
};

/**
 * Creates a reset request, or replaces an existing one for the
 * same email with a fresh OTP. Also clears isOtpVerified so a
 * previously verified-but-unfinished attempt cannot be reused.
 */
const upsertPasswordReset = async (data) => {
    const { email, otpHash, otpExpiresAt } = data;

    return PasswordReset.findOneAndUpdate(
        { email },
        {
            email,
            otpHash,
            otpExpiresAt,
            otpAttempts: 0,
            isOtpVerified: false,
            lastOtpSentAt: new Date(),
        },
        {
            returnDocument: "after",
            upsert: true,
            runValidators: true,
        }
    );
};

/**
 * Regenerates the OTP on an existing reset request (used by
 * resend), resetting the attempt counter and verified flag.
 */
const refreshPasswordResetOtp = async (
    passwordResetId,
    { otpHash, otpExpiresAt }
) => {
    return PasswordReset.findByIdAndUpdate(
        passwordResetId,
        {
            otpHash,
            otpExpiresAt,
            otpAttempts: 0,
            isOtpVerified: false,
            lastOtpSentAt: new Date(),
        },
        { returnDocument: "after" }
    );
};

const incrementPasswordResetOtpAttempts = async (
    passwordResetId
) => {
    return PasswordReset.findByIdAndUpdate(
        passwordResetId,
        { $inc: { otpAttempts: 1 } },
        { returnDocument: "after" }
    );
};

const markPasswordResetOtpVerified = async (passwordResetId) => {
    return PasswordReset.findByIdAndUpdate(
        passwordResetId,
        { isOtpVerified: true },
        { returnDocument: "after" }
    );
};

const deletePasswordReset = async (passwordResetId) => {
    return PasswordReset.findByIdAndDelete(passwordResetId);
};

export {
    findPasswordResetByEmail,
    upsertPasswordReset,
    refreshPasswordResetOtp,
    incrementPasswordResetOtpAttempts,
    markPasswordResetOtpVerified,
    deletePasswordReset,
};
