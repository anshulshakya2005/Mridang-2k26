import mongoose, { Schema } from "mongoose";

const pendingSignupSchema = new Schema(
    {
        fullName: {
            type: String,
            required: true,
            trim: true,
        },

        rollNo: {
            type: String,
            required: true,
            trim: true,
        },

        college: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
            index: true,
        },

        phone: {
            type: String,
            required: true,
            trim: true,
        },

        // Already bcrypt-hashed before being stored here.
        // The plaintext password is never persisted, even
        // temporarily.
        passwordHash: {
            type: String,
            required: true,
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
    },
    {
        timestamps: true,
    }
);

// TTL index: MongoDB automatically deletes the document once
// otpExpiresAt is in the past, so abandoned/expired signups
// clean themselves up without any extra job.
pendingSignupSchema.index(
    { otpExpiresAt: 1 },
    { expireAfterSeconds: 0 }
);

export const PendingSignup = mongoose.model(
    "PendingSignup",
    pendingSignupSchema
);
