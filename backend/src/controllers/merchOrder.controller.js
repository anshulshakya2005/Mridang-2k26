import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { validateMerchOrderInput } from "../utils/validateMerchOrderInput.util.js";
import { sendMerchOrderConfirmationEmail } from "../utils/mailer.util.js";

import {
    getMerchItem,
    getMerchPrice,
    getMerchImageUrl,
    getMerchPageUrl,
    getPublicCatalogue,
} from "../config/merchCatalogue.js";

import {
    MAX_PROOF_BYTES,
    ALLOWED_PROOF_FORMATS,
    isCloudinaryConfigured,
    buildProofFolder,
    signProofUpload,
    getProofAsset,
} from "../utils/cloudinary.util.js";

import { text } from "../utils/text.util.js";

import {
    createMerchOrder,
    findMerchOrderByReference,
    findMerchOrdersByUser,
    findMerchOrderByProofEtag,
} from "../repository/merchOrder.repository.js";

const DUPLICATE_KEY_ERROR_CODE = 11000;

const DUPLICATE_REFERENCE_MESSAGE =
    "This payment reference has already been used for another order";

/*
 * Two messages for one collision, chosen by who owns the existing
 * order.
 *
 * The same screenshot turning up twice is far more often a buyer
 * retrying after a dropped response - flaky wifi, phone sleeping, a
 * back-button - than anyone reusing a payment. Telling that person
 * their screenshot "belongs to another order" reads as a rejection, so
 * they pay again or panic. Giving them the order code tells the truth:
 * it already worked.
 */
const buildOwnOrderMessage = (orderCode) =>
    `You have already placed this order. Your order code is ${orderCode} - check your email for the confirmation.`;

const DUPLICATE_PROOF_MESSAGE =
    "This payment screenshot has already been submitted for another order. Please upload the screenshot for this specific payment.";

const UPLOADS_UNAVAILABLE_MESSAGE =
    "Payment proof uploads are not configured yet. Please contact the organisers.";

/**
 * Shapes an order for the client. Deliberately omits the proof's
 * publicId and the buyer's snapshotted contact details - the buyer
 * already knows their own details, and the proof pointer is only ever
 * needed by the admin dashboard.
 */
const toPublicOrder = (order) => ({
    id: order._id,
    orderCode: order.orderCode,
    item: {
        itemId: order.item.itemId,
        label: order.item.label,
    },
    size: order.size,
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    totalAmount: order.totalAmount,
    paymentReference: order.payment.reference,
    paymentStatus: order.paymentStatus,
    status: order.status,
    createdAt: order.createdAt,
});

/**
 * GET /api/merch/catalogue
 * Public. Lets the frontend render prices from the same source that
 * charges for them, instead of keeping its own copy that could drift.
 */
const getCatalogue = asyncHandler(async (req, res) => {
    return res.status(200).json(
        new ApiResponse(
            200,
            { items: getPublicCatalogue() },
            "Merchandise catalogue"
        )
    );
});

/**
 * POST /api/merch/orders/upload-signature
 * Requires `protect`. Returns a narrowly-scoped signature so the
 * browser can upload its payment proof straight to Cloudinary without
 * the file passing through this server.
 *
 * The public id is generated server-side and tied to the caller's own
 * folder, so a client cannot aim the upload anywhere else - altering
 * any signed value invalidates the signature at Cloudinary's end.
 */
const createProofUploadSignature = asyncHandler(async (req, res) => {
    if (!isCloudinaryConfigured()) {
        throw new ApiError(503, UPLOADS_UNAVAILABLE_MESSAGE);
    }

    const signature = signProofUpload(req.user._id.toString());

    return res
        .status(200)
        .json(new ApiResponse(200, signature, "Upload signature issued"));
});

/**
 * POST /api/merch/orders
 * Requires `protect`.
 *
 * Merch differs from event registration: it is paid at order time
 * because the order has to be placed with the vendor by phone. So a
 * payment reference and an uploaded proof are both mandatory, and an
 * organiser verifies them afterwards from the admin dashboard.
 *
 * The price is resolved from config/merchCatalogue.js and the buyer's
 * contact details from req.user. Neither is read from the request body,
 * so a direct API call cannot set its own price or impersonate someone.
 */
const placeMerchOrder = asyncHandler(async (req, res) => {
    const errors = validateMerchOrderInput(req.body);

    if (errors.length > 0) {
        throw new ApiError(400, errors[0], errors);
    }

    const itemId = text(req.body.itemId);
    const size = text(req.body.size);
    const quantity = Number(req.body.quantity);
    const proofPublicId = text(req.body.proofPublicId);

    // Optional - checkout does not collect it; an organiser may add it
    // during verification.
    const paymentReference = text(req.body.paymentReference)
        ? text(req.body.paymentReference).toUpperCase()
        : undefined;

    const item = getMerchItem(itemId);

    if (!item) {
        throw new ApiError(400, "Unknown merchandise item");
    }

    const unitPrice = getMerchPrice(itemId, size);

    if (unitPrice === null) {
        throw new ApiError(
            400,
            `Size ${size} is not available for this item`
        );
    }

    /* Ownership is checked with a string comparison BEFORE spending a
       Cloudinary API call, so an obviously forged path costs nothing.
       Without this, a caller could reference someone else's uploaded
       proof by guessing its public id. */
    const expectedPrefix = `${buildProofFolder(
        req.user._id.toString()
    )}/`;

    if (!proofPublicId.startsWith(expectedPrefix)) {
        throw new ApiError(
            403,
            "This payment proof does not belong to your account"
        );
    }

    /* Only relevant when a UTR was supplied. Checked up front purely
       for a clearer message - the sparse unique index is the actual
       guarantee, and the catch below handles the race where two
       requests arrive together. */
    if (paymentReference) {
        const existingByReference = await findMerchOrderByReference(
            paymentReference
        );

        if (existingByReference) {
            throw new ApiError(409, DUPLICATE_REFERENCE_MESSAGE);
        }
    }

    if (!isCloudinaryConfigured()) {
        throw new ApiError(503, UPLOADS_UNAVAILABLE_MESSAGE);
    }

    /* Confirms the asset actually exists rather than trusting the
       client's word, and gives us Cloudinary's own metadata - including
       the etag content hash used to spot reused screenshots. */
    const asset = await getProofAsset(proofPublicId);

    if (!asset) {
        throw new ApiError(
            400,
            "Payment proof upload was not found. Please attach the screenshot again."
        );
    }

    /* The etag is the anti-reuse guard now that checkout does not ask
       for a UTR, so an asset without one cannot be accepted - it would
       leave the order unprotected. In practice Cloudinary always
       returns it. */
    if (!asset.etag) {
        throw new ApiError(
            400,
            "Could not verify the payment screenshot. Please upload it again."
        );
    }

    /* Size and type are enforced HERE, not in the browser.
       signProofUpload returns maxBytes/allowedFormats to the client, but
       those are advisory hints for the UI: the Cloudinary signature
       covers only public_id, timestamp and type, so nothing stops a
       caller uploading anything the account plan allows. This is the
       only place the limits actually bind. Same checks as
       resolveSubmissionFiles in campusAmbassador.controller.js. */
    if (asset.bytes > MAX_PROOF_BYTES) {
        throw new ApiError(
            400,
            "The payment screenshot must be 10MB or smaller"
        );
    }

    if (
        asset.format &&
        !ALLOWED_PROOF_FORMATS.includes(asset.format.toLowerCase())
    ) {
        throw new ApiError(
            400,
            `Unsupported file type. Allowed: ${ALLOWED_PROOF_FORMATS.join(", ")}`
        );
    }

    /* Blocks rather than merely flags: with no UTR, reusing one
       screenshot across orders would otherwise be the easy way to get
       several shirts for one payment. Checked here for a clear message;
       the unique index on payment.proof.etag is the real guarantee. */
    const existingByProof = await findMerchOrderByProofEtag(asset.etag);

    if (existingByProof) {
        throw new ApiError(
            409,
            existingByProof.user.equals(req.user._id)
                ? buildOwnOrderMessage(existingByProof.orderCode)
                : DUPLICATE_PROOF_MESSAGE
        );
    }

    const totalAmount = unitPrice * quantity;

    let order;

    try {
        order = await createMerchOrder({
            user: req.user._id,

            // Snapshotted from the account, never from the body.
            fullName: req.user.name,
            email: req.user.email,
            phone: req.user.phone,
            college: req.user.college,
            rollNo: req.user.rollNo,

            item: {
                itemId,
                label: item.label,
            },

            size,
            quantity,
            unitPrice,
            totalAmount,

            payment: {
                provider: "UPI",

                // Left off the document entirely when absent, so the
                // sparse unique index skips it rather than treating
                // every UTR-less order as the same value.
                ...(paymentReference ? { reference: paymentReference } : {}),

                proof: {
                    publicId: asset.publicId,
                    etag: asset.etag,
                    bytes: asset.bytes,
                    format: asset.format,
                    uploadedAt: new Date(),
                },
            },
        });
    } catch (error) {
        /* Two unique indexes can collide here and they need different
           messages, so the key that actually failed decides which one -
           reporting "reference already used" for a duplicated
           screenshot would send the buyer looking for the wrong
           problem. */
        if (error?.code === DUPLICATE_KEY_ERROR_CODE) {
            const collidedOnProof = Boolean(
                error?.keyPattern?.["payment.proof.etag"]
            );

            if (!collidedOnProof) {
                throw new ApiError(409, DUPLICATE_REFERENCE_MESSAGE);
            }

            /* This branch is the double-submit race: two requests with
               the same screenshot arriving together, so the pre-check
               above passed for both and the index rejected the loser.
               That is precisely the impatient-retry case, so it needs
               the same "you already ordered" wording - re-read the
               winner to find out whose it is. */
            const winner = await findMerchOrderByProofEtag(asset.etag);

            throw new ApiError(
                409,
                winner?.user?.equals(req.user._id)
                    ? buildOwnOrderMessage(winner.orderCode)
                    : DUPLICATE_PROOF_MESSAGE
            );
        }

        throw error;
    }

    // Deliberately NOT awaited, same as event registration: the order
    // is persisted, so a slow mail provider must not hold the response.
    sendMerchOrderConfirmationEmail(req.user.email, {
        fullName: req.user.name,
        orderCode: order.orderCode,
        itemLabel: order.item.label,
        size: order.size,
        quantity: order.quantity,
        totalAmount: order.totalAmount,

        /* Resolved from the catalogue rather than stored on the order:
           both are presentation-only, and keeping them out of the
           document means re-uploading artwork or moving the site does
           not leave old orders pointing at a dead URL. */
        imageUrl: getMerchImageUrl(itemId),
        merchUrl: getMerchPageUrl(),
    })
        .then(() => {
            console.log(
                `Merch order confirmation email sent to ${req.user.email} for ${order.orderCode}`
            );
        })
        .catch((error) => {
            console.error(
                "Failed to send merch order confirmation email:",
                error.message
            );
        });

    return res.status(201).json(
        new ApiResponse(
            201,
            toPublicOrder(order),
            "Order placed. We will verify your payment and confirm shortly."
        )
    );
});

/**
 * GET /api/merch/orders/mine
 * Requires `protect`. The caller's own orders, newest first.
 */
const getMyMerchOrders = asyncHandler(async (req, res) => {
    const orders = await findMerchOrdersByUser(req.user._id);

    return res.status(200).json(
        new ApiResponse(
            200,
            { orders: orders.map(toPublicOrder) },
            "Your merchandise orders"
        )
    );
});

export {
    getCatalogue,
    createProofUploadSignature,
    placeMerchOrder,
    getMyMerchOrders,
};
