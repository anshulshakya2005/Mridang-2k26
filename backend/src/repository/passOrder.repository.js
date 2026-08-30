import crypto from "crypto";

import { PassOrder } from "../models/passOrder.model.js";

const DUPLICATE_KEY_ERROR_CODE = 11000;

// Ambiguous glyphs (0/O, 1/I) are left out so a code read aloud at the
// entry gate cannot be mistyped. Same alphabet as merch order codes.
const PASS_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const PASS_CODE_LENGTH = 6;
const PASS_CODE_MAX_ATTEMPTS = 5;

const generatePassCode = () => {
    let suffix = "";

    for (let i = 0; i < PASS_CODE_LENGTH; i++) {
        // crypto.randomInt, not Math.random: the code is shown at the
        // gate, so it should not be guessable from one already issued.
        const index = crypto.randomInt(0, PASS_CODE_ALPHABET.length);
        suffix += PASS_CODE_ALPHABET[index];
    }

    // P for pass, mirroring MRD-M- for merch, so an organiser can tell
    // at a glance which kind of code they are looking at.
    return `MRD-P-${suffix}`;
};

/**
 * Creates a pass purchase, generating a unique passCode.
 *
 * A duplicate-key error here can come from any of three unique indexes
 * and they need opposite handling: a passCode collision is pure bad luck
 * and should be retried with a fresh code, while a proof.etag or
 * payment.reference collision means that screenshot or UTR is already
 * spent and must bubble up so the controller can return 409. keyPattern
 * tells them apart - retrying a reuse collision would loop until it gave
 * up and then report the wrong error.
 */
const createPassOrder = async (data) => {
    let lastError = null;

    for (let attempt = 0; attempt < PASS_CODE_MAX_ATTEMPTS; attempt++) {
        try {
            return await PassOrder.create({
                ...data,
                passCode: generatePassCode(),
            });
        } catch (error) {
            const isDuplicate =
                error?.code === DUPLICATE_KEY_ERROR_CODE;

            const collidedOnPassCode = Boolean(
                error?.keyPattern?.passCode
            );

            if (isDuplicate && collidedOnPassCode) {
                lastError = error;
                continue;
            }

            throw error;
        }
    }

    throw lastError;
};

/**
 * @param {boolean} includeAadhaar
 *   Aadhaar is `select: false` on the schema, so it has to be asked for.
 *   The admin detail view and the CSV export need it (someone on the gate
 *   compares it to a physical card); nothing else should.
 */
const findPassOrderById = async (passOrderId, includeAadhaar = false) => {
    const query = PassOrder.findById(passOrderId);

    return includeAadhaar ? query.select("+aadhaar") : query;
};

const findPassOrderByReference = async (reference) => {
    if (!reference) {
        return null;
    }

    return PassOrder.findOne({ "payment.reference": reference });
};

/*
 * Selects Aadhaar deliberately, even though this feeds a buyer-facing
 * endpoint: toPublicPass needs the value in memory to produce the masked
 * form ("XXXX XXXX 9012"). It is masked before it leaves the server, so
 * the full number never reaches the browser - but without this the
 * buyer's own history would show a blank where the create response showed
 * a mask, for no reason the reader could see.
 */
const findPassOrdersByUser = async (userId) => {
    return PassOrder.find({ user: userId })
        .select("+aadhaar")
        .sort({ createdAt: -1 });
};

/**
 * Finds the purchase already holding this proof image, by content hash.
 *
 * Returns the document rather than a count so the caller can tell WHOSE
 * purchase it is: the same buyer retrying after a dropped response needs
 * a completely different message from a screenshot genuinely belonging
 * to someone else.
 */
const findPassOrderByProofEtag = async (etag) => {
    if (!etag) {
        return null;
    }

    return PassOrder.findOne({ "payment.proof.etag": etag });
};

/**
 * Filtered, paginated listing for the admin dashboard.
 *
 * Every filter is optional and omitted keys are dropped rather than
 * being sent as undefined, which Mongo would otherwise try to match
 * literally. Returns the page plus the total so the UI can paginate.
 */
const findPassOrders = async ({
    passId,
    family,
    paymentStatus,
    status,
    gender,
    search,
    page = 1,
    limit = 25,
    includeAadhaar = false,
} = {}) => {
    const filter = {};

    if (passId) {
        filter["pass.passId"] = passId;
    }

    if (family) {
        filter["pass.family"] = family;
    }

    if (paymentStatus) {
        filter.paymentStatus = paymentStatus;
    }

    if (status) {
        filter.status = status;
    }

    /* Matches a purchase where ANY member has this gender, which is what
       "show me the passes with women in them" means when organisers are
       working out mattress splits for the common hall. */
    if (gender) {
        filter["members.gender"] = gender;
    }

    /* Free-text search over the handles an organiser would actually be
       given at the gate or on a call: a pass code, the buyer's details,
       a bank reference - and crucially a MEMBER's name, because the
       person standing there may not be the one who paid.

       Escaped before becoming a regex so a stray "(" pasted from a chat
       cannot throw or build an expensive pattern. */
    if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const rx = new RegExp(escaped, "i");

        filter.$or = [
            { passCode: rx },
            { fullName: rx },
            { email: rx },
            { phone: rx },
            { rollNo: rx },
            { college: rx },
            { "members.name": rx },
            { "payment.reference": rx },

            /* Searchable even though it is `select: false` - projection
               affects what comes BACK, not what can be matched. Useful at
               the gate: someone hands over a card, and this finds the
               booking it belongs to. Digits only, so a name typed into
               the box cannot accidentally probe Aadhaar values. */
            ...(/^\d{4,12}$/.test(search.replace(/[\s-]/g, ""))
                ? [
                      {
                          aadhaar: new RegExp(
                              search.replace(/[\s-]/g, "")
                          ),
                      },
                  ]
                : []),
        ];
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
    const skip = (safePage - 1) * safeLimit;

    const listQuery = PassOrder.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit);

    if (includeAadhaar) {
        listQuery.select("+aadhaar");
    }

    const [orders, total] = await Promise.all([
        listQuery,
        PassOrder.countDocuments(filter),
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
 * Records an organiser's payment decision. Kept here so the
 * verification fields are only ever written in one place.
 */
const setPassOrderVerification = async (
    passOrderId,
    { paymentStatus, verifiedBy, note = "" }
) => {
    return PassOrder.findByIdAndUpdate(
        passOrderId,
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
 * Marks a pass as issued (wristbands handed over) or cancelled.
 *
 * Separate from setPassOrderVerification because they answer different
 * questions - "did they pay" and "did they turn up" - and folding them
 * into one call would let a gate action silently overwrite a payment
 * decision's note and timestamp.
 */
const setPassOrderStatus = async (passOrderId, status) => {
    return PassOrder.findByIdAndUpdate(
        passOrderId,
        { status },
        { returnDocument: "after", runValidators: true }
    );
};

/**
 * Same filters as findPassOrders but a flat list, for CSV export.
 * Hard-capped so an export cannot pull an unbounded collection into
 * memory.
 */
const findPassOrdersForExport = async (filters = {}) => {
    const { orders } = await findPassOrders({
        ...filters,
        page: 1,
        limit: 200,

        // The export is the sheet organisers work from at the gate, so it
        // is one of the two places the full number is needed.
        includeAadhaar: true,
    });

    return orders;
};

/**
 * Headline counts for the dashboard landing view.
 *
 * `verifiedMembers` is the number that actually matters operationally:
 * how many people are coming, not how many payments were taken. A single
 * purchase can cover ten.
 */
const summarisePassOrders = async () => {
    const [row] = await PassOrder.aggregate([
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
                totalMembers: { $sum: "$memberCount" },
                verifiedMembers: {
                    $sum: {
                        $cond: [
                            { $eq: ["$paymentStatus", "PAID"] },
                            "$memberCount",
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
            totalMembers: 0,
            verifiedMembers: 0,
            verifiedRevenue: 0,
        }
    );
};

/**
 * Head count by gender for every pass that includes stay - the sheet
 * used to decide how many mattresses go in which hall.
 *
 * Unwinds `members` so each person is counted individually rather than
 * once per purchase. Only PAID purchases count: laying out bedding
 * against unverified payments is how a fest ends up short.
 *
 * CANCELLED purchases are excluded, but ISSUED ones are not - somebody
 * who has already collected their wristband still needs a mattress.
 */
const summarisePassStay = async () => {
    return PassOrder.aggregate([
        {
            $match: {
                includesStay: true,
                paymentStatus: "PAID",
                status: { $ne: "CANCELLED" },
            },
        },
        { $unwind: "$members" },
        {
            $group: {
                _id: {
                    passId: "$pass.passId",
                    label: "$pass.label",
                    nights: "$nights",
                    gender: "$members.gender",
                },
                people: { $sum: 1 },
            },
        },
        { $sort: { "_id.label": 1, "_id.gender": 1 } },
    ]);
};

/**
 * Purchases and head count per pass, verified and total.
 * Feeds the per-pass breakdown on the dashboard summary.
 */
const countPassOrdersByPass = async () => {
    return PassOrder.aggregate([
        { $match: { status: { $ne: "CANCELLED" } } },
        {
            $group: {
                _id: { passId: "$pass.passId", label: "$pass.label" },
                total: { $sum: 1 },
                verified: {
                    $sum: {
                        $cond: [{ $eq: ["$paymentStatus", "PAID"] }, 1, 0],
                    },
                },
                members: { $sum: "$memberCount" },
                verifiedMembers: {
                    $sum: {
                        $cond: [
                            { $eq: ["$paymentStatus", "PAID"] },
                            "$memberCount",
                            0,
                        ],
                    },
                },
            },
        },
        { $sort: { "_id.label": 1 } },
    ]);
};

export {
    generatePassCode,
    createPassOrder,
    findPassOrderById,
    findPassOrderByReference,
    findPassOrdersByUser,
    findPassOrderByProofEtag,
    findPassOrders,
    findPassOrdersForExport,
    setPassOrderVerification,
    setPassOrderStatus,
    summarisePassOrders,
    summarisePassStay,
    countPassOrdersByPass,
};
