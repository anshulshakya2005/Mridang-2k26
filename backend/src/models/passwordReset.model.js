import mongoose, { Schema } from "mongoose";

/*
 * Staging record for a "forgot password" attempt.
 *
 * Deliberately mirrors PendingSignup: the OTP is stored hashed,
 * attempts are counted, and lastOtpSentAt drives the resend
 * cooldown. The new password is NOT staged here - it is supplied
 * at the final reset step together with the OTP, so a leaked
 * record never contains a usable credential.
 */
const passwordResetSchema = new Schema(
    {
        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
            index: true,
        },

        otpHash: {
            type: String,
            required: true,
        },

        otpExpiresAt: {
            type: Date,
            required: true,
        },

        otpAttempts: {
            type: Number,
            default: 0,
        },

        lastOtpSentAt: {
            type: Date,
            required: true,
        },

        // Set once the user has entered a correct OTP. This only
        // gates the UI's "choose a new password" step - the reset
        // endpoint still re-verifies the OTP itself, so this flag
        // alone can never authorise a password change.
        isOtpVerified: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);

// TTL index: MongoDB removes the document once otpExpiresAt has
// passed, so abandoned reset attempts clean themselves up.
passwordResetSchema.index(
    { otpExpiresAt: 1 },
    { expireAfterSeconds: 0 }
);

export const PasswordReset = mongoose.model(
    "PasswordReset",
    passwordResetSchema
);
