import mongoose, { Schema } from "mongoose";

import {
    MERCH_SIZES,
    MAX_QUANTITY_PER_ORDER,
} from "../config/merchCatalogue.js";

/*
 * Payment proof metadata. The image itself lives in Cloudinary, not
 * here: Atlas M0 is 512MB shared with every other collection, and a
 * phone screenshot is 0.5-3MB, so storing the bytes would exhaust the
 * cluster within a few hundred orders. Only the pointer is stored.
 *
 * `etag` is Cloudinary's content hash. It is indexed but NOT unique on
 * purpose - the goal is to let an admin SEE that the same screenshot
 * was submitted against several orders, not to block the second one
 * outright (two people legitimately paying identical amounts from the
 * same device is unusual but possible).
 */
const paymentProofSchema = new Schema(
    {
        publicId: {
            type: String,
            required: true,
            trim: true,
        },

        /*
         * Cloudinary's content hash. Required, and uniquely indexed
         * below, because it is now the primary anti-reuse guard: the
         * UTR field was dropped from the checkout form (it was friction
         * for the buyer), so "one screenshot, one order" is what stops
         * a single payment being submitted for several shirts.
         *
         * Two genuinely different screenshots always hash differently,
         * so a collision means the same image really was re-sent.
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
 * A merchandise pre-order.
 *
 * Unlike event registrations - which are settled manually over
 * WhatsApp - merch is paid at order time, because the order has to be
 * placed with the vendor by phone. So the payment reference and proof
 * are required up front and an organiser verifies them afterwards.
 *
 * Buyer contact fields are snapshotted from the logged-in user at
 * order time and are never trusted from client input, matching
 * eventRegistration.model.js. unitPrice/totalAmount are likewise
 * computed server-side from config/merchCatalogue.js - the client
 * never sends a price.
 */
const merchOrderSchema = new Schema(
    {
        // Short human-readable reference for vendor calls and WhatsApp
        // threads, e.g. MRD-M-7QK4T2.
        orderCode: {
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

        item: {
            itemId: {
                type: String,
                required: true,
                trim: true,
            },

            // Snapshotted so renaming a product later does not rewrite
            // the history of orders already placed.
            label: {
                type: String,
                required: true,
                trim: true,
            },
        },

        size: {
            type: String,
            required: true,
            enum: MERCH_SIZES,
        },

        quantity: {
            type: Number,
            required: true,
            min: 1,
            max: MAX_QUANTITY_PER_ORDER,
        },

        // Both resolved from the catalogue at order time, so an order
        // keeps the price it was actually charged even if the
        // catalogue changes later.
        unitPrice: {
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
             * Optional. The checkout form no longer asks for a UTR -
             * it was one more thing to mistype while paying - so this
             * is left here only so an organiser can fill it in from the
             * screenshot during verification, which keeps the admin
             * view searchable by bank reference.
             *
             * Left unset rather than defaulted to "": the unique index
             * below is sparse, and a shared empty string would make
             * every UTR-less order collide with the next.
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

        // Same enum as eventRegistration.model.js so both flows read
        // identically in the admin dashboard.
        paymentStatus: {
            type: String,
            enum: ["PENDING", "PAID", "FAILED"],
            default: "PENDING",
        },

        status: {
            type: String,
            enum: ["PLACED", "CANCELLED", "FULFILLED"],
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
 * One screenshot, one order. This is the main anti-reuse guard now
 * that the UTR field is gone from checkout - without it the same
 * payment could be submitted over and over for different shirts. A
 * collision surfaces as duplicate-key 11000, which the controller
 * turns into a clear 409 rather than a 500.
 */
merchOrderSchema.index(
    { "payment.proof.etag": 1 },
    { unique: true }
);

/*
 * Sparse, because a UTR is optional and only gets filled in by an
 * organiser during verification. Sparse means the many orders without
 * one are skipped by the index entirely instead of all colliding on a
 * single missing value - but any UTR that IS recorded still cannot be
 * attached to two different orders.
 */
merchOrderSchema.index(
    { "payment.reference": 1 },
    { unique: true, sparse: true }
);

// "My orders", newest first.
merchOrderSchema.index({ user: 1, createdAt: -1 });

/*
 * The remaining indexes exist for the admin dashboard's filters -
 * by payment state, by product, and by size - so those queries stay
 * cheap once there are a few thousand orders.
 */
merchOrderSchema.index({ paymentStatus: 1, createdAt: -1 });
merchOrderSchema.index({ status: 1, createdAt: -1 });
merchOrderSchema.index({ "item.itemId": 1, createdAt: -1 });
merchOrderSchema.index({ size: 1 });



export const MerchOrder = mongoose.model(
    "MerchOrder",
    merchOrderSchema
);
