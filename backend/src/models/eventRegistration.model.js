import mongoose, { Schema } from "mongoose";

// Events are hardcoded on the frontend (no Event collection),
// so a registration is only ever tied to an event by its title
// string. Contact fields (email/phone/college/rollNo) are
// snapshotted from the logged-in user at registration time -
// they are never trusted from client input.
const eventRegistrationSchema = new Schema(
    {
        user: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        eventTitle: {
            type: String,
            required: true,
            trim: true,
        },

        // Team events use teamName; individual events use first/middle/last.
        teamName: {
            type: String,
            default: "",
            trim: true,
        },

        firstName: {
            type: String,
            default: "",
            trim: true,
        },

        middleName: {
            type: String,
            default: "",
            trim: true,
        },

        lastName: {
            type: String,
            default: "",
            trim: true,
        },

        // Snapshotted from the User account, not client input.
        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
        },

        phone: {
            type: String,
            required: true,
            trim: true,
        },

        college: {
            type: String,
            required: true,
            trim: true,
        },

        rollNo: {
            type: String,
            required: true,
            trim: true,
        },

        numberOfMembers: {
            type: Number,
            required: true,
            min: 1,
        },

        performanceLink: {
            type: String,
            default: "",
            trim: true,
        },

        message: {
            type: String,
            default: "",
            trim: true,
            maxlength: 600,
        },

        /*
         * Optional referral code, typically a campus ambassador's.
         * Uppercased so "abc123" and "ABC123" are the same code when an
         * organiser counts attributions.
         *
         * Deliberately NOT validated against the ambassador list: codes
         * are handed out informally and a typo should not block a
         * registration. It is a recorded claim, not a verified link.
         */
        referralCode: {
            type: String,
            default: "",
            trim: true,
            uppercase: true,
            maxlength: 40,
        },

        // Payments are handled manually over WhatsApp - this
        // is just a record for the organisers to update.
        paymentStatus: {
            type: String,
            enum: ["PENDING", "PAID", "FAILED"],
            default: "PENDING",
        },

        status: {
            type: String,
            enum: ["REGISTERED", "CANCELLED"],
            default: "REGISTERED",
        },
    },
    {
        timestamps: true,
    }
);

// One registration per user per event. Case-insensitive so
// "Star Night" and "star night" are treated as the same event.
eventRegistrationSchema.index(
    { user: 1, eventTitle: 1 },
    {
        unique: true,
        collation: { locale: "en", strength: 2 },
    }
);

// Speeds up "how many people registered for event X" lookups.
eventRegistrationSchema.index({ eventTitle: 1 });

export const EventRegistration = mongoose.model(
    "EventRegistration",
    eventRegistrationSchema
);
