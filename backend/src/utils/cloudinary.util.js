import crypto from "crypto";

import { v2 as cloudinary } from "cloudinary";

/*
 * Cloudinary access for merch payment proofs.
 *
 * Why Cloudinary and not Mongo: Atlas M0 is 512MB shared with every
 * other collection and a phone screenshot is 0.5-3MB, so a few hundred
 * orders would exhaust the cluster. express.json is also capped at 1mb
 * in app.js, which base64 would blow straight past.
 *
 * Why the browser uploads DIRECTLY: proxying multipart through a free
 * Render instance is slow and would mean raising that 1mb limit and
 * adding multer. Instead the backend only signs a narrowly-scoped
 * upload and the file never touches our server.
 *
 * Proofs are uploaded with delivery type "authenticated", which means
 * BOTH the original and any derived version require a signed URL -
 * unlike the default "upload" type, where anyone holding the URL can
 * view the asset. Payment screenshots carry names, UPI handles and UTR
 * numbers, so they must not be publicly fetchable.
 */

/*
 * One root folder per thing being paid for.
 *
 * Kept separate rather than dumping everything under one "proofs" tree
 * so that browsing the Cloudinary console, or deleting a season's worth
 * of screenshots afterwards, does not require reading the database to
 * work out what each asset was for.
 *
 * PROOF_ROOT_FOLDER stays the default everywhere it was already the
 * implicit value, so existing merch assets keep resolving.
 */
const PROOF_ROOT_FOLDER = "mridang/merch-proofs";
const PASS_PROOF_ROOT_FOLDER = "mridang/pass-proofs";

/* Ambassador task submissions. Kept in their own tree for the same reason as the
   two above: a season's worth of assets can be found or removed without reading
   the database to work out what each one was.

   Folders are keyed by PORTAL ACCOUNT id, not site user id — portal accounts are
   a separate identity, and the id in the path is what proves an asset belongs to
   the ambassador attaching it. */
const SUBMISSION_ROOT_FOLDER = "mridang/ambassador-submissions";

// Cloudinary's free plan rejects anything larger than 10MB.
const MAX_PROOF_BYTES = 10 * 1024 * 1024;

const ALLOWED_PROOF_FORMATS = [
    "jpg",
    "jpeg",
    "png",
    "webp",
    "heic",
    "pdf",
];

// Short-lived on purpose: an admin-facing proof URL should not stay
// valid if it ends up in a log, a screenshot or a shared browser tab.
const SIGNED_URL_TTL_SECONDS = 300;

const NOT_FOUND_STATUS = 404;

let isConfigured = false;

/**
 * Configures the SDK on first use, reading env at call time rather
 * than at import time so module load order relative to dotenv cannot
 * leave it half-initialised (the same reason mailer.util.js defers).
 */
const getClient = () => {
    if (isConfigured) {
        return cloudinary;
    }

    const {
        CLOUDINARY_CLOUD_NAME,
        CLOUDINARY_API_KEY,
        CLOUDINARY_API_SECRET,
    } = process.env;

    if (
        !CLOUDINARY_CLOUD_NAME ||
        !CLOUDINARY_API_KEY ||
        !CLOUDINARY_API_SECRET
    ) {
        throw new Error(
            "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET."
        );
    }

    cloudinary.config({
        cloud_name: CLOUDINARY_CLOUD_NAME,
        api_key: CLOUDINARY_API_KEY,
        api_secret: CLOUDINARY_API_SECRET,
        secure: true,
    });

    isConfigured = true;

    return cloudinary;
};

const isCloudinaryConfigured = () => {
    return Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
            process.env.CLOUDINARY_API_KEY &&
            process.env.CLOUDINARY_API_SECRET
    );
};

/**
 * Every user's proofs live under their own folder, which is what lets
 * the order controller prove an uploaded asset belongs to the caller
 * instead of taking the client's word for it.
 */
const buildProofFolder = (userId, root = PROOF_ROOT_FOLDER) => {
    return `${root}/${userId}`;
};

/**
 * Signs a single upload.
 *
 * The FULL path goes in public_id rather than being split into
 * folder + public_id. Two reasons: the value the client sends must
 * match the signed value exactly, so there is one thing to compare
 * instead of two; and the Admin API later looks the asset up by its
 * full public id, so storing that same string avoids reassembling it.
 *
 * The public id is generated here, not supplied by the client, so a
 * caller cannot aim the upload at another user's folder - any tampering
 * changes the signed string and Cloudinary rejects the upload.
 */
const signProofUpload = (userId, root = PROOF_ROOT_FOLDER) => {
    const client = getClient();

    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = `${buildProofFolder(
        userId,
        root
    )}/${timestamp}-${crypto.randomBytes(8).toString("hex")}`;

    const paramsToSign = {
        public_id: publicId,
        timestamp,
        type: "authenticated",
    };

    const signature = client.utils.api_sign_request(
        paramsToSign,
        process.env.CLOUDINARY_API_SECRET
    );

    return {
        cloudName: process.env.CLOUDINARY_CLOUD_NAME,
        apiKey: process.env.CLOUDINARY_API_KEY,
        uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`,

        // The client must send these back verbatim alongside the file.
        publicId,
        timestamp,
        signature,
        type: "authenticated",

        // Advisory limits so the UI can reject a bad file before
        // spending the user's bandwidth. Re-checked server-side after
        // upload from Cloudinary's own metadata.
        maxBytes: MAX_PROOF_BYTES,
        allowedFormats: ALLOWED_PROOF_FORMATS,
    };
};

/**
 * Fetches an uploaded proof's metadata from Cloudinary.
 *
 * Returns null when the asset does not exist, so the caller can reject
 * an order that references a publicId which was never uploaded.
 */
const getProofAsset = async (publicId) => {
    const client = getClient();

    try {
        /* image_metadata is required to get `etag` back.
         *
         * The upload response includes an etag, but api.resource() omits
         * it from its DEFAULT payload - verified against the live API:
         * the plain response has 19 keys and no etag, while
         * image_metadata:true returns 27 keys including it. The `fields`
         * option does NOT help (etag is not a selectable field), and
         * search's with_field rejects it outright.
         *
         * It has to come from here rather than from the client's copy of
         * the upload response, because the etag is the anti-reuse guard -
         * a value the browser could edit would guard nothing.
         */
        const asset = await client.api.resource(publicId, {
            type: "authenticated",
            image_metadata: true,
        });

        return {
            publicId: asset.public_id,
            etag: asset.etag || "",
            bytes: asset.bytes || 0,
            format: asset.format || "",
        };
    } catch (error) {
        const status =
            error?.error?.http_code || error?.http_code;

        if (status === NOT_FOUND_STATUS) {
            return null;
        }

        throw error;
    }
};

/**
 * Short-lived signed URL so an organiser can view a proof.
 * Authenticated assets are not publicly fetchable, so this is the only
 * way to render one in the admin dashboard.
 */
const buildSignedProofUrl = (
    publicId,
    ttlSeconds = SIGNED_URL_TTL_SECONDS
) => {
    const client = getClient();

    return client.url(publicId, {
        type: "authenticated",
        sign_url: true,
        secure: true,
        expires_at: Math.floor(Date.now() / 1000) + ttlSeconds,
    });
};

/**
 * Removes a proof. Intended for cleaning up assets that were uploaded
 * but never attached to an order, which happens whenever someone
 * abandons the payment step after picking a file.
 */
const deleteProofAsset = async (publicId) => {
    const client = getClient();

    return client.uploader.destroy(publicId, {
        type: "authenticated",
        invalidate: true,
    });
};

export {
    PROOF_ROOT_FOLDER,
    PASS_PROOF_ROOT_FOLDER,
    SUBMISSION_ROOT_FOLDER,
    MAX_PROOF_BYTES,
    ALLOWED_PROOF_FORMATS,
    isCloudinaryConfigured,
    buildProofFolder,
    signProofUpload,
    getProofAsset,
    buildSignedProofUrl,
    deleteProofAsset,
};
