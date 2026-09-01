import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { validatePassOrderInput } from "../utils/validatePassOrderInput.util.js";

import { sendPassOrderConfirmationEmail } from "../utils/mailer.util.js";

import {
    normaliseAadhaar,
    maskAadhaar,
} from "../utils/aadhaar.util.js";

import {
    getPass,
    getPassPricePerPerson,
    getPassesPageUrl,
    getPublicPassCatalogue,
    resolveMemberBand,
} from "../config/passCatalogue.js";

import {
    MAX_PROOF_BYTES,
    ALLOWED_PROOF_FORMATS,
    isCloudinaryConfigured,
    buildProofFolder,
    signProofUpload,
    getProofAsset,
    PASS_PROOF_ROOT_FOLDER,
} from "../utils/cloudinary.util.js";

import { text } from "../utils/text.util.js";

import {
    createPassOrder,
    findPassOrderByReference,
    findPassOrdersByUser,
    findPassOrderByProofEtag,
} from "../repository/passOrder.repository.js";

// Cross-checked so one screenshot cannot buy a pass AND a t-shirt - see
// the note where it is used.
import { findMerchOrderByProofEtag } from "../repository/merchOrder.repository.js";

const DUPLICATE_KEY_ERROR_CODE = 11000;

const DUPLICATE_REFERENCE_MESSAGE =
    "This payment reference has already been used for another purchase";

/*
 * Two messages for one collision, chosen by who owns the existing
 * record.
 *
 * The same screenshot turning up twice is far more often a buyer
 * retrying after a dropped response - flaky wifi, phone sleeping, a
 * back-button - than anyone reusing a payment. Telling that person their
 * screenshot "belongs to another purchase" reads as a rejection, so they
 * pay again or panic. Giving them the pass code tells the truth: it
 * already worked.
 */
const buildOwnPassMessage = (passCode) =>
    `You have already bought this pass. Your pass code is ${passCode} - check your email for the confirmation.`;

const DUPLICATE_PROOF_MESSAGE =
    "This payment screenshot has already been submitted for another purchase. Please upload the screenshot for this specific payment.";

const UPLOADS_UNAVAILABLE_MESSAGE =
    "Payment proof uploads are not configured yet. Please contact the organisers.";

/**
 * Shapes a purchase for the client.
 *
 * Deliberately omits the proof's publicId and the buyer's snapshotted
 * contact details - the buyer already knows their own details, and the
 * proof pointer is only ever needed by the admin dashboard.
 *
 * Aadhaar comes back MASKED ("XXXX XXXX 9012"), never in full. It is
 * enough for the buyer to confirm which card they entered, and it means a
 * full government ID is not sitting in a browser tab or a response body
 * that did not need it.
 */
const toPublicPass = (order) => ({
    id: order._id,
    passCode: order.passCode,
    aadhaarMasked: maskAadhaar(order.aadhaar),
    pass: {
        passId: order.pass.passId,
        label: order.pass.label,
        family: order.pass.family,
    },
    includesStay: order.includesStay,
    nights: order.nights,
    memberCount: order.memberCount,
    memberBand: order.memberBand,
    members: order.members.map((member) => ({
        name: member.name,
        gender: member.gender,
    })),
    pricePerPerson: order.pricePerPerson,
    totalAmount: order.totalAmount,
    paymentReference: order.payment.reference,
    paymentStatus: order.paymentStatus,
    status: order.status,
    createdAt: order.createdAt,
});

/**
 * GET /api/passes/catalogue
 *
 * Public. Lets the page render prices from the same source that charges
 * for them, instead of keeping its own copy that could drift. Composite
 * entries carry the exact head counts allowed inside each band, so the
 * checkout picker does not hardcode the bands a second time.
 */
const getPassCatalogue = asyncHandler(async (req, res) => {
    return res.status(200).json(
        new ApiResponse(
            200,
            { passes: getPublicPassCatalogue() },
            "Pass catalogue"
        )
    );
});

/**
 * POST /api/passes/orders/upload-signature
 *
 * Requires `protect`. Returns a narrowly-scoped signature so the browser
 * can upload its payment proof straight to Cloudinary without the file
 * passing through this server.
 *
 * The public id is generated server-side and tied to the caller's own
 * folder under the PASS root, so a client cannot aim the upload anywhere
 * else - altering any signed value invalidates the signature at
 * Cloudinary's end.
 */
const createPassProofUploadSignature = asyncHandler(async (req, res) => {
    if (!isCloudinaryConfigured()) {
        throw new ApiError(503, UPLOADS_UNAVAILABLE_MESSAGE);
    }

    const signature = signProofUpload(
        req.user._id.toString(),
        PASS_PROOF_ROOT_FOLDER
    );

    return res
        .status(200)
        .json(new ApiResponse(200, signature, "Upload signature issued"));
});

/**
 * POST /api/passes/orders
 * Requires `protect`.
 *
 * A pass is paid for at purchase time, like merch and unlike event
 * registration, so an uploaded proof is mandatory and an organiser
 * verifies it afterwards from the admin dashboard.
 *
 * The per-head rate is resolved from config/passCatalogue.js using ONLY
 * the head count, and the buyer's contact details come from req.user.
 * Neither is read from the request body, so a direct API call cannot set
 * its own price, claim a cheaper group-size band, or impersonate someone.
 */
const placePassOrder = asyncHandler(async (req, res) => {
    const errors = validatePassOrderInput(req.body);

    if (errors.length > 0) {
        throw new ApiError(400, errors[0], errors);
    }

    const passId = text(req.body.passId);
    const memberCount = Number(req.body.memberCount);
    const proofPublicId = text(req.body.proofPublicId);

    // Stored as twelve bare digits, so "1234 5678 9012" and
    // "1234-5678-9012" cannot end up as two different records.
    const aadhaar = normaliseAadhaar(req.body.aadhaar);

    // Optional - checkout does not collect it; an organiser may add it
    // during verification.
    const paymentReference = text(req.body.paymentReference)
        ? text(req.body.paymentReference).toUpperCase()
        : undefined;

    const pass = getPass(passId);

    if (!pass) {
        throw new ApiError(400, "Unknown pass");
    }

    /* The band and the rate are both DERIVED from the head count. Any
       `memberBand` or `pricePerPerson` in the body is ignored outright -
       reading either would let a party of two pay the 8-10 rate. */
    const memberBand = resolveMemberBand(memberCount);
    const pricePerPerson = getPassPricePerPerson(passId, memberCount);

    if (pricePerPerson === null) {
        throw new ApiError(
            400,
            `This pass is not available for ${memberCount} members`
        );
    }

    /* Normalised here rather than in the validator, which only reports
       problems. Gender is upper-cased to match the schema enum, and the
       name is trimmed so " Rahul " and "Rahul" are not two people. */
    const members = req.body.members.map((member) => ({
        name: text(member.name),
        gender: text(member.gender).toUpperCase(),
    }));

    /* Ownership is checked with a string comparison BEFORE spending a
       Cloudinary API call, so an obviously forged path costs nothing.
       Without this, a caller could reference someone else's uploaded
       proof by guessing its public id.

       The PASS root is required, so a merch proof cannot be presented
       here either. */
    const expectedPrefix = `${buildProofFolder(
        req.user._id.toString(),
        PASS_PROOF_ROOT_FOLDER
    )}/`;

    if (!proofPublicId.startsWith(expectedPrefix)) {
        throw new ApiError(
            403,
            "This payment proof does not belong to your account"
        );
    }

    /* Only relevant when a UTR was supplied. Checked up front purely for
       a clearer message - the sparse unique index is the actual
       guarantee, and the catch below handles the race where two requests
       arrive together. */
    if (paymentReference) {
        const existingByReference = await findPassOrderByReference(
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

    /* The etag is the anti-reuse guard, so an asset without one cannot be
       accepted - it would leave the purchase unprotected. In practice
       Cloudinary always returns it. */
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

    /* Checked against BOTH collections.
     *
     * A unique index cannot span collections, so the index on this model
     * alone would still let one screenshot buy a pass and a t-shirt -
     * two products for one payment. Passes cost more than merch, so this
     * is the direction worth guarding. One extra indexed lookup.
     *
     * Own-purchase wording only applies to a pass: if the collision is
     * with the caller's own MERCH order, "you already bought this pass"
     * would be wrong, so that falls through to the generic message. */
    const [existingPass, existingMerch] = await Promise.all([
        findPassOrderByProofEtag(asset.etag),
        findMerchOrderByProofEtag(asset.etag),
    ]);

    if (existingPass) {
        throw new ApiError(
            409,
            existingPass.user.equals(req.user._id)
                ? buildOwnPassMessage(existingPass.passCode)
                : DUPLICATE_PROOF_MESSAGE
        );
    }

    if (existingMerch) {
        throw new ApiError(409, DUPLICATE_PROOF_MESSAGE);
    }

    const totalAmount = pricePerPerson * memberCount;

    let order;

    try {
        order = await createPassOrder({
            user: req.user._id,

            // Snapshotted from the account, never from the body.
            fullName: req.user.name,
            email: req.user.email,
            phone: req.user.phone,
            college: req.user.college,
            rollNo: req.user.rollNo,

            aadhaar,

            pass: {
                passId,
                label: pass.label,
                family: pass.family,
            },

            includesStay: pass.includesStay,
            nights: pass.nights,

            memberCount,
            members,
            memberBand,
            pricePerPerson,
            totalAmount,

            referralCode: req.body.referralCode?.trim() || "",
            eventsParticipated: req.body.eventsParticipated?.trim(),

            payment: {
                provider: "UPI",

                // Left off the document entirely when absent, so the
                // sparse unique index skips it rather than treating
                // every UTR-less purchase as the same value.
                ...(paymentReference
                    ? { reference: paymentReference }
                    : {}),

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
           reporting "reference already used" for a duplicated screenshot
           would send the buyer looking for the wrong problem. */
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
               the same "you already bought this" wording - re-read the
               winner to find out whose it is. */
            const winner = await findPassOrderByProofEtag(asset.etag);

            throw new ApiError(
                409,
                winner?.user?.equals(req.user._id)
                    ? buildOwnPassMessage(winner.passCode)
                    : DUPLICATE_PROOF_MESSAGE
            );
        }

        throw error;
    }

    /* Deliberately NOT awaited, matching merch and event registration:
       the purchase is persisted, so a slow mail provider must not hold
       the response open and leave the buyer staring at a spinner. */
    sendPassOrderConfirmationEmail(req.user.email, {
        fullName: req.user.name,
        passCode: order.passCode,
        passLabel: order.pass.label,
        memberCount: order.memberCount,
        members: order.members,
        pricePerPerson: order.pricePerPerson,
        totalAmount: order.totalAmount,
        includesStay: order.includesStay,
        nights: order.nights,

        /* Resolved at send time rather than stored on the purchase: it is
           presentation-only, so moving the site later must not leave old
           records pointing at a dead URL. */
        passesUrl: getPassesPageUrl(),
    })
        .then(() => {
            console.log(
                `Pass confirmation email sent to ${req.user.email} for ${order.passCode}`
            );
        })
        .catch((error) => {
            console.error(
                "Failed to send pass confirmation email:",
                error.message
            );
        });

    return res.status(201).json(
        new ApiResponse(
            201,
            toPublicPass(order),
            "Pass booked. We will verify your payment and confirm shortly."
        )
    );
});

/**
 * GET /api/passes/orders/mine
 * Requires `protect`. The caller's own passes, newest first.
 */
const getMyPasses = asyncHandler(async (req, res) => {
    const orders = await findPassOrdersByUser(req.user._id);

    return res.status(200).json(
        new ApiResponse(
            200,
            { passes: orders.map(toPublicPass) },
            "Your passes"
        )
    );
});

export {
    getPassCatalogue,
    createPassProofUploadSignature,
    placePassOrder,
    getMyPasses,
};
