import { PendingSignup } from "../models/pendingSignup.model.js";

const findPendingByEmail = async (email) => {
    return PendingSignup.findOne({ email });
};

/**
 * Creates a brand new pending signup, or replaces an existing
 * one for the same email with fresh data + a fresh OTP. This
 * covers the case where a user abandons the flow and restarts
 * signup before the previous pending record expired.
 */
const upsertPendingSignup = async (data) => {
    const {
        fullName,
        rollNo,
        college,
        email,
        phone,
        passwordHash,
        otpHash,
        otpExpiresAt,
    } = data;

    return PendingSignup.findOneAndUpdate(
        { email },
        {
            fullName,
            rollNo,
            college,
            email,
            phone,
            passwordHash,
            otpHash,
            otpExpiresAt,
            otpAttempts: 0,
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
 * Regenerates the OTP fields on an existing pending signup
 * (used by resend), without touching the staged form data.
 */
const refreshPendingOtp = async (
    pendingSignupId,
    { otpHash, otpExpiresAt }
) => {
    return PendingSignup.findByIdAndUpdate(
        pendingSignupId,
        {
            otpHash,
            otpExpiresAt,
            otpAttempts: 0,
            lastOtpSentAt: new Date(),
        },
        { returnDocument: "after" }
    );
};

const incrementOtpAttempts = async (pendingSignupId) => {
    return PendingSignup.findByIdAndUpdate(
        pendingSignupId,
        { $inc: { otpAttempts: 1 } },
        { returnDocument: "after" }
    );
};

const deletePendingSignup = async (pendingSignupId) => {
    return PendingSignup.findByIdAndDelete(pendingSignupId);
};

export {
    findPendingByEmail,
    upsertPendingSignup,
    refreshPendingOtp,
    incrementOtpAttempts,
    deletePendingSignup,
};
