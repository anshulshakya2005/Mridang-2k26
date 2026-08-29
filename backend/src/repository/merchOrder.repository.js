import crypto from "crypto";

import { MerchOrder } from "../models/merchOrder.model.js";

const DUPLICATE_KEY_ERROR_CODE = 11000;

// Ambiguous glyphs (0/O, 1/I) are left out so a code read aloud over
// the phone to the vendor cannot be mistyped.
const ORDER_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const ORDER_CODE_LENGTH = 6;
const ORDER_CODE_MAX_ATTEMPTS = 5;

const generateOrderCode = () => {
    let suffix = "";

    for (let i = 0; i < ORDER_CODE_LENGTH; i++) {
        // crypto.randomInt, not Math.random: the code is a
        // customer-facing identifier, so it should not be guessable
        // from a previously issued one.
        const index = crypto.randomInt(0, ORDER_CODE_ALPHABET.length);
        suffix += ORDER_CODE_ALPHABET[index];
    }

    return `MRD-M-${suffix}`;
};

/**
 * Creates an order, generating a unique orderCode.
 *
 * A duplicate-key error here can come from EITHER unique index, and
 * they need opposite handling: an orderCode collision is pure bad luck
 * and should be retried with a fresh code, while a payment.reference
 * collision means this UTR was already used and must bubble up so the
 * controller can return 409. keyPattern tells them apart - retrying a
 * reference collision would just loop until it gave up and then report
 * the wrong error.
 */
const createMerchOrder = async (data) => {
    let lastError = null;

    for (let attempt = 0; attempt < ORDER_CODE_MAX_ATTEMPTS; attempt++) {
        try {
            return await MerchOrder.create({
                ...data,
                orderCode: generateOrderCode(),
            });
        } catch (error) {
            const isDuplicate =
                error?.code === DUPLICATE_KEY_ERROR_CODE;

            const collidedOnOrderCode = Boolean(
                error?.keyPattern?.orderCode
            );

            if (isDuplicate && collidedOnOrderCode) {
                lastError = error;
                continue;
            }

            throw error;
        }
    }

    throw lastError;
};

const findMerchOrderById = async (orderId) => {
    return MerchOrder.findById(orderId);
};

const findMerchOrderByReference = async (reference) => {
    return MerchOrder.findOne({ "payment.reference": reference });
};

const findMerchOrdersByUser = async (userId) => {
    return MerchOrder.find({ user: userId }).sort({ createdAt: -1 });
};

/**
 * Finds the order already holding this proof image, by content hash.
 *
 * Returns the document rather than a count so the caller can tell WHOSE
 * order it is: the same buyer retrying after a dropped response needs a
 * completely different message from a screenshot genuinely belonging to
 * someone else.
 */
const findMerchOrderByProofEtag = async (etag) => {
    if (!etag) {
        return null;
    }

    return MerchOrder.findOne({ "payment.proof.etag": etag });
};

/**
 * Filtered, paginated listing for the admin dashboard.
 *
 * Every filter is optional and omitted keys are dropped rather than
 * being sent as undefined, which Mongo would otherwise try to match
 * literally. Returns the page plus the total so the UI can paginate.
 */
const findMerchOrders = async ({
    itemId,
    size,
    paymentStatus,
    status,
    search,
    page = 1,
    limit = 25,
} = {}) => {
    const filter = {};

    if (itemId) {
        filter["item.itemId"] = itemId;
    }

    if (size) {
        filter.size = size;
    }

    if (paymentStatus) {
        filter.paymentStatus = paymentStatus;
    }

    if (status) {
        filter.status = status;
    }

    /* Free-text search over the handles an organiser would actually be
       given on a call: an order code, a name, an email, a phone number,
       a roll no, or a bank reference. Escaped before becoming a regex so
       a stray "(" pasted from a chat cannot throw or build an expensive
       pattern. */
    if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const rx = new RegExp(escaped, "i");

        filter.$or = [
            { orderCode: rx },
            { fullName: rx },
            { email: rx },
            { phone: rx },
            { rollNo: rx },
            { college: rx },
            { "payment.reference": rx },
        ];
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
    const skip = (safePage - 1) * safeLimit;

    const [orders, total] = await Promise.all([
        MerchOrder.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(safeLimit),
        MerchOrder.countDocuments(filter),
    ]);

    return {
        orders,
        total,
        page: safePage,
        limit: safeLimit,
        pages: Math.ceil(total / safeLimit) || 1,
    };
};

/**
 * Records an organiser's payment decision. Used by the admin
 * dashboard; kept here so the verification fields are only ever
 * written in one place.
 */
const setMerchOrderVerification = async (
    orderId,
    { paymentStatus, verifiedBy, note = "" }
) => {
    return MerchOrder.findByIdAndUpdate(
        orderId,
        {
            paymentStatus,
            verification: {
                verifiedBy,
                verifiedAt: new Date(),
                note,
            },
        },
        { returnDocument: "after", runValidators: true }
    );
};

/**
 * Same filters as findMerchOrders but a flat list, for CSV export.
 * Hard-capped so an export cannot pull an unbounded collection into
 * memory.
 */
const findMerchOrdersForExport = async (filters = {}) => {
    const { orders } = await findMerchOrders({
        ...filters,
        page: 1,
        limit: 200,
    });

    return orders;
};

/**
 * Quantities grouped by item and size - the numbers actually read down
 * the phone to the vendor.
 *
 * Only PAID orders count towards `verifiedQty`: producing stock against
 * unverified payments is how a fest ends up with unpaid shirts.
 */
const summariseMerchOrdersForVendor = async () => {
    return MerchOrder.aggregate([
        { $match: { status: { $ne: "CANCELLED" } } },
        {
            $group: {
                _id: { itemId: "$item.itemId", label: "$item.label", size: "$size" },
                totalQty: { $sum: "$quantity" },
                verifiedQty: {
                    $sum: {
                        $cond: [
                            { $eq: ["$paymentStatus", "PAID"] },
                            "$quantity",
                            0,
                        ],
                    },
                },
                orders: { $sum: 1 },
                revenue: {
                    $sum: {
                        $cond: [
                            { $eq: ["$paymentStatus", "PAID"] },
                            "$totalAmount",
                            0,
                        ],
                    },
                },
            },
        },
        { $sort: { "_id.label": 1, "_id.size": 1 } },
    ]);
};

/**
 * Headline counts for the dashboard landing view.
 */
const summariseMerchOrders = async () => {
    const [row] = await MerchOrder.aggregate([
        {
            $group: {
                _id: null,
                total: { $sum: 1 },
                verified: {
                    $sum: {
                        $cond: [{ $eq: ["$paymentStatus", "PAID"] }, 1, 0],
                    },
                },
                unverified: {
                    $sum: {
                        $cond: [
                            { $eq: ["$paymentStatus", "PENDING"] },
                            1,
                            0,
                        ],
                    },
                },
                rejected: {
                    $sum: {
                        $cond: [
                            { $eq: ["$paymentStatus", "FAILED"] },
                            1,
                            0,
                        ],
                    },
                },
                verifiedRevenue: {
                    $sum: {
                        $cond: [
                            { $eq: ["$paymentStatus", "PAID"] },
                            "$totalAmount",
                            0,
                        ],
                    },
                },
            },
        },
    ]);

    return (
        row || {
            total: 0,
            verified: 0,
            unverified: 0,
            rejected: 0,
            verifiedRevenue: 0,
        }
    );
};

export {
    createMerchOrder,
    findMerchOrderById,
    findMerchOrderByReference,
    findMerchOrdersByUser,
    findMerchOrderByProofEtag,
    findMerchOrders,
    findMerchOrdersForExport,
    summariseMerchOrdersForVendor,
    summariseMerchOrders,
    setMerchOrderVerification,
};
