import mongoose, { Schema } from "mongoose";

import {
    PASS_FAMILIES,
    GENDERS,
    EVENTS_PARTICIPATED_OPTIONS,
    MAX_MEMBERS,
} from "../config/passCatalogue.js";

/*
 * Payment proof metadata, identical in shape to the one on
 * merchOrder.model.js. The image itself lives in Cloudinary, not here:
 * Atlas M0 is 512MB shared with every other collection and a phone
 * screenshot is 0.5-3MB, so storing bytes would exhaust the cluster.
 * Only the pointer is stored.
 *
 * Deliberately duplicated rather than imported from the merch model.
 * Sharing it would couple two collections that are free to diverge, and
 * a Mongoose subschema instance carries its own options - reusing the
 * object across two parent schemas invites surprises. It is nine lines.
 */
const paymentProofSchema = new Schema(
    {
        publicId: {
            type: String,
            required: true,
            trim: true,
        },

        /*
         * Cloudinary's content hash, and the primary anti-reuse guard.
         * Checkout does not ask for a UTR, so "one screenshot, one
         * purchase" is what stops a single payment buying several
         * passes. Uniquely indexed below.
         */
        etag: {
            type: String,
            required: true,
            trim: true,
        },

        bytes: {
            type: Number,
            default: 0,
        },

        format: {
            type: String,
            default: "",
            trim: true,
        },

        uploadedAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        _id: false,
    }
);

/*
 * One member covered by a pass.
 *
 * Name and gender only. There is no room allocation - everyone gets a
 * mattress in a common hall - so gender exists purely to answer "how
 * many male and how many female mattresses do we lay out", which the
 * admin stay export aggregates. No phone per member: the buyer is the
 * single point of contact and their number is snapshotted on the order.
 */
const passMemberSchema = new Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80,
        },

        gender: {
            type: String,
            required: true,
            enum: GENDERS,
        },
    },
    {
        _id: false,
    }
);

/*
 * A pass purchase.
 *
 * ONE DOCUMENT IS ONE PURCHASE COVERING N PEOPLE, not one person. A
 * group of six buying a 3-day composite pass is a single document with
 * six entries in `members`. That matches how groups actually turn up,
 * and it matches the pricing: the per-head rate depends on the size of
 * the group, so the group is the thing being sold to.
 *
 * Named PassOrder rather than Pass for symmetry with MerchOrder, and
 * because a bare "Pass" would read like one person's entitlement.
 *
 * Buyer contact fields are snapshotted from the logged-in user at
 * purchase time and are never trusted from client input, matching
 * merchOrder.model.js and eventRegistration.model.js. pricePerPerson,
 * totalAmount and memberBand are likewise computed server-side from
 * config/passCatalogue.js - the client sends a head count and nothing
 * else about money.
 */
const passOrderSchema = new Schema(
    {
        /*
         * Short human-readable reference, e.g. MRD-P-7QK4T2. This is the
         * artefact checked at the gate before bands are handed out, so
         * it is printed large in both emails.
         */
        passCode: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            uppercase: true,
        },

        user: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // Snapshotted from the User account, not client input.
        fullName: {
            type: String,
            required: true,
            trim: true,
        },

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

        /*
         * The booker's Aadhaar, stored as twelve bare digits with any
         * spaces or hyphens already stripped.
         *
         * ONE PER PURCHASE, for the person booking - not one per member.
         * Organisers wanted a single government ID to check at the gate,
         * and the member list carries names and genders only.
         *
         * SENSITIVE. Never logged, never emailed, and never returned to a
         * buyer in full - toPublicPass sends maskAadhaar() output. Only
         * the admin dashboard sees all twelve, because whoever is on the
         * gate has to compare them against a physical card.
         *
         * Deliberately NOT uniquely indexed: one person legitimately
         * buying a Day-1 pass and a Day-3 pass would collide, and
         * blocking that would be worse than the duplicate it prevents.
         * `select: false` keeps it out of any query that does not ask,
         * so it cannot leak through a future endpoint by accident.
         */
        aadhaar: {
            type: String,
            required: true,
            trim: true,
            select: false,
            match: [/^\d{12}$/, "Aadhaar number must be 12 digits"],
        },

        pass: {
            passId: {
                type: String,
                required: true,
                trim: true,
            },

            /*
             * Snapshotted so renaming a pass later does not rewrite the
             * history of passes already sold - the same reasoning as
             * item.label on a merch order.
             */
            label: {
                type: String,
                required: true,
                trim: true,
            },

            family: {
                type: String,
                required: true,
                enum: Object.values(PASS_FAMILIES),
            },
        },

        // Snapshotted from the catalogue for the same reason as label:
        // an old pass should keep describing what was actually bought.
        includesStay: {
            type: Boolean,
            required: true,
        },

        nights: {
            type: Number,
            required: true,
            min: 0,
        },

        memberCount: {
            type: Number,
            required: true,
            min: 1,
            max: MAX_MEMBERS,
        },

        members: {
            type: [passMemberSchema],
            required: true,
            validate: {
                /*
                 * memberCount is what the price was calculated from, so
                 * a mismatch would mean charging for a different number
                 * of people than the document lists - and the gate would
                 * be checking an incomplete name list.
                 */
                validator: function (value) {
                    return (
                        Array.isArray(value) &&
                        value.length === this.memberCount
                    );
                },
                message:
                    "members must contain exactly memberCount entries",
            },
        },

        /*
         * Derived server-side by resolveMemberBand(memberCount) and
         * stored for the record. NEVER read from the request body:
         * accepting a client-sent band would let a party of two claim
         * the 8-10 rate.
         *
         * Optional because day passes have a flat rate and no band.
         */
        memberBand: {
            type: String,
            default: null,
        },

        // Both resolved from the catalogue at purchase time, so a pass
        // keeps the price it was actually charged even if the catalogue
        // changes later.
        pricePerPerson: {
            type: Number,
            required: true,
            min: 0,
        },

        totalAmount: {
            type: Number,
            required: true,
            min: 0,
        },

        payment: {
            provider: {
                type: String,
                default: "UPI",
                trim: true,
            },

            /*
             * Optional. Checkout does not ask for a UTR - it is one more
             * thing to mistype while paying - so this exists only so an
             * organiser can fill it in from the screenshot during
             * verification, which keeps the admin view searchable by
             * bank reference.
             *
             * Left unset rather than defaulted to "": the unique index
             * below is sparse, and a shared empty string would make
             * every UTR-less purchase collide with the next.
             */
            reference: {
                type: String,
                trim: true,
                uppercase: true,
            },

            proof: {
                type: paymentProofSchema,
                required: true,
            },
        },

        /*
         * Optional referral code, typically a campus ambassador's.
         * Uppercased so the same code always groups together.
         *
         * Not validated against the ambassador list on purpose: a typo
         * must not block a paid order. It records what the buyer
         * claimed, for an organiser to reconcile.
         */
        referralCode: {
            type: String,
            default: "",
            trim: true,
            uppercase: true,
            maxlength: 40,
        },

        /*
         * How many Mridang events the buyer has participated in.
         * Mandatory at checkout, and a fixed set of buckets rather than a
         * free number so the answers stay countable in the admin view.
         * "3+" is a bucket, hence String rather than Number.
         */
        eventsParticipated: {
            type: String,
            required: true,
            enum: EVENTS_PARTICIPATED_OPTIONS,
        },

        // Same enum as merchOrder.model.js and
        // eventRegistration.model.js, so all three read identically in
        // the admin dashboard and one display mapping covers them all.
        paymentStatus: {
            type: String,
            enum: ["PENDING", "PAID", "FAILED"],
            default: "PENDING",
        },

        /*
         * ISSUED means the wristbands or ID cards were handed over at
         * entry. That is the real end state for a pass - unlike merch
         * there is nothing to ship - so it replaces MerchOrder's
         * FULFILLED.
         */
        status: {
            type: String,
            enum: ["PLACED", "CANCELLED", "ISSUED"],
            default: "PLACED",
        },

        // Filled in by an organiser from the admin dashboard.
        verification: {
            verifiedBy: {
                type: Schema.Types.ObjectId,
                ref: "User",
                default: null,
            },

            verifiedAt: {
                type: Date,
                default: null,
            },

            note: {
                type: String,
                default: "",
                trim: true,
                maxlength: 600,
            },
        },
    },
    {
        timestamps: true,
    }
);

/*
 * One screenshot, one purchase. Without this the same payment could be
 * submitted over and over for different passes. A collision surfaces as
 * duplicate-key 11000, which the controller turns into a clear 409
 * rather than a 500.
 *
 * NOTE: a unique index cannot span collections, so this does not by
 * itself stop one screenshot buying a pass AND a t-shirt. The pass
 * controller closes that by also looking the etag up in MerchOrder
 * before inserting.
 */
passOrderSchema.index(
    { "payment.proof.etag": 1 },
    { unique: true }
);

/*
 * Sparse, because a UTR is optional and only gets filled in by an
 * organiser during verification. Sparse means the many purchases without
 * one are skipped by the index entirely instead of all colliding on a
 * single missing value - but any UTR that IS recorded still cannot be
 * attached to two different purchases.
 */
passOrderSchema.index(
    { "payment.reference": 1 },
    { unique: true, sparse: true }
);

// "My passes", newest first.
passOrderSchema.index({ user: 1, createdAt: -1 });

/*
 * The remaining indexes exist for the admin dashboard's filters - by
 * payment state, by pass, by family and by issue state - so those
 * queries stay cheap once there are a few thousand rows.
 */
passOrderSchema.index({ paymentStatus: 1, createdAt: -1 });
passOrderSchema.index({ status: 1, createdAt: -1 });
passOrderSchema.index({ "pass.passId": 1, createdAt: -1 });
passOrderSchema.index({ "pass.family": 1, createdAt: -1 });

export const PassOrder = mongoose.model("PassOrder", passOrderSchema);
