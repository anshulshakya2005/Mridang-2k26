import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { toCsv, sendCsv, timestampedName } from "../utils/csv.util.js";
import { text } from "../utils/text.util.js";

import {
    isAdminConfigured,
    verifyAdminCredentials,
    signAdminToken,
    setAdminCookie,
    clearAdminCookie,
} from "../utils/adminAuth.util.js";

import {
    findRegistrations,
    findRegistrationById,
    findRegistrationsForExport,
    distinctEventTitles,
    setRegistrationReview,
    countRegistrationsByEvent,
} from "../repository/eventRegistration.repository.js";

import {
    findMerchOrders,
    findMerchOrderById,
    findMerchOrdersForExport,
    summariseMerchOrders,
    summariseMerchOrdersForVendor,
    setMerchOrderVerification,
} from "../repository/merchOrder.repository.js";

import {
    findPassOrders,
    findPassOrderById,
    findPassOrdersForExport,
    setPassOrderVerification,
    setPassOrderStatus,
    summarisePassOrders,
    summarisePassStay,
    countPassOrdersByPass,
} from "../repository/passOrder.repository.js";

import {
    getPublicCatalogue,
    MERCH_SIZES,
} from "../config/merchCatalogue.js";

import {
    GENDERS,
    PASS_FAMILIES,
    getPass,
    getPassIdsInOrder,
} from "../config/passCatalogue.js";

import { formatAadhaar } from "../utils/aadhaar.util.js";

import {
    isCloudinaryConfigured,
    buildSignedProofUrl,
} from "../utils/cloudinary.util.js";

import {
    sendMerchOrderVerifiedEmail,
    sendPassVerifiedEmail,
} from "../utils/mailer.util.js";

/*
 * The dashboard talks in "verified / unverified / rejected" while the
 * database stores PAID / PENDING / FAILED - the same enum the public
 * site already writes, and the same one event registrations use.
 *
 * Translating here rather than migrating the schema keeps one source of
 * truth: the buyer-facing flow and the organiser-facing flow cannot
 * drift apart into two vocabularies for the same field.
 */
const REVIEW_TO_PAYMENT_STATUS = {
    verified: "PAID",
    unverified: "PENDING",
    rejected: "FAILED",
};

const PAYMENT_STATUS_VALUES = ["PENDING", "PAID", "FAILED"];

/**
 * Accepts either vocabulary, so the API is usable by hand as well as by
 * the dashboard. Returns null for anything unrecognised so the caller
 * can reject rather than silently ignoring a typo'd filter.
 */
const resolvePaymentStatus = (value) => {
    if (!value) {
        return undefined;
    }

    const raw = String(value).trim();

    if (PAYMENT_STATUS_VALUES.includes(raw.toUpperCase())) {
        return raw.toUpperCase();
    }

    return REVIEW_TO_PAYMENT_STATUS[raw.toLowerCase()] || null;
};

const readListParams = (req) => ({
    page: req.query.page,
    limit: req.query.limit,
    search: text(req.query.search) || undefined,
    status: text(req.query.status).toUpperCase() || undefined,
});

/* ============================================================
   AUTH
   ============================================================ */

/**
 * POST /api/admin/login
 * The only unauthenticated admin route.
 */
const adminLogin = asyncHandler(async (req, res) => {
    if (!isAdminConfigured()) {
        throw new ApiError(
            503,
            "Admin access is not configured on the server"
        );
    }

    const username = text(req.body?.username);
    const password = req.body?.password;

    if (!username || !password) {
        throw new ApiError(400, "Username and password are required");
    }

    /* One message for both a wrong username and a wrong password, so the
       response cannot be used to discover whether a username exists. */
    if (!verifyAdminCredentials(username, password)) {
        throw new ApiError(401, "Invalid username or password");
    }

    setAdminCookie(res, signAdminToken());

    return res
        .status(200)
        .json(new ApiResponse(200, { username }, "Signed in"));
});

const adminLogout = asyncHandler(async (req, res) => {
    clearAdminCookie(res);

    return res
        .status(200)
        .json(new ApiResponse(200, {}, "Signed out"));
});

const getAdminSession = asyncHandler(async (req, res) => {
    return res
        .status(200)
        .json(new ApiResponse(200, { admin: req.admin }, "Session"));
});

/* ============================================================
   SUMMARY
   ============================================================ */

const getAdminSummary = asyncHandler(async (req, res) => {
    const [merch, byEvent, passes, byPass] = await Promise.all([
        summariseMerchOrders(),
        countRegistrationsByEvent(),
        summarisePassOrders(),
        countPassOrdersByPass(),
    ]);

    const registrationTotals = byEvent.reduce(
        (acc, row) => ({
            total: acc.total + row.total,
            verified: acc.verified + row.verified,
        }),
        { total: 0, verified: 0 }
    );

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                merch: {
                    total: merch.total,
                    verified: merch.verified,
                    unverified: merch.unverified,
                    rejected: merch.rejected,
                    verifiedRevenue: merch.verifiedRevenue,
                },
                registrations: {
                    total: registrationTotals.total,
                    verified: registrationTotals.verified,
                    unverified:
                        registrationTotals.total -
                        registrationTotals.verified,
                    byEvent: byEvent.map((row) => ({
                        eventTitle: row._id,
                        total: row.total,
                        verified: row.verified,
                    })),
                },
                passes: {
                    total: passes.total,
                    verified: passes.verified,
                    unverified: passes.unverified,
                    rejected: passes.rejected,

                    /* Head count, not purchase count. One purchase can
                       cover ten people, so this is the number that
                       decides how many wristbands to print and how many
                       mattresses to lay out. */
                    totalMembers: passes.totalMembers,
                    verifiedMembers: passes.verifiedMembers,
                    verifiedRevenue: passes.verifiedRevenue,
                    byPass: byPass.map((row) => ({
                        passId: row._id.passId,
                        label: row._id.label,
                        total: row.total,
                        verified: row.verified,
                        members: row.members,
                        verifiedMembers: row.verifiedMembers,
                    })),
                },
            },
            "Dashboard summary"
        )
    );
});

/**
 * GET /api/admin/filters
 * Everything the dashboard needs to populate its dropdowns, in one
 * request instead of three.
 */
const getAdminFilters = asyncHandler(async (req, res) => {
    const events = await distinctEventTitles();

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                events,
                merchItems: getPublicCatalogue().map((item) => ({
                    itemId: item.itemId,
                    label: item.label,
                })),
                sizes: MERCH_SIZES,

                /* In catalogue order (day 1, 2, 3, then composite), NOT
                   alphabetical - sorting on the id string would list
                   jashan before junoon before prarambh, i.e. day 3
                   first. */
                passes: getPassIdsInOrder().map((passId) => ({
                    passId,
                    label: getPass(passId).label,
                    family: getPass(passId).family,
                })),
                passFamilies: Object.values(PASS_FAMILIES),
                genders: GENDERS,
                reviewStates: Object.keys(REVIEW_TO_PAYMENT_STATUS),
            },
            "Filter options"
        )
    );
});

/* ============================================================
   REGISTRATIONS
   ============================================================ */

const REGISTRATION_COLUMNS = [
    { key: "createdAt", header: "Registered At", map: (r) => r.createdAt?.toISOString() },
    { key: "eventTitle", header: "Event" },
    {
        key: "name",
        header: "Team/Participant Name",
        map: (r) => {
            // If team name exists, use it; otherwise construct full name
            if (r.teamName) {
                return r.teamName;
            }
            return [r.firstName, r.middleName, r.lastName]
                .filter(Boolean)
                .join(" ");
        },
    },
    { key: "email", header: "Email" },
    { key: "phone", header: "Phone" },
    { key: "college", header: "College" },
    { key: "rollNo", header: "Roll No" },
    { key: "numberOfMembers", header: "Members" },
    { key: "performanceLink", header: "Performance Link" },
    { key: "message", header: "Message" },
    { key: "referralCode", header: "Referral Code", map: (r) => r.referralCode || "" },
    { key: "paymentStatus", header: "Payment" },
    { key: "status", header: "Status" },
];

const listRegistrations = asyncHandler(async (req, res) => {
    const paymentStatus = resolvePaymentStatus(req.query.paymentStatus);

    if (paymentStatus === null) {
        throw new ApiError(400, "Unknown payment status filter");
    }

    const result = await findRegistrations({
        ...readListParams(req),
        eventTitle: text(req.query.event) || undefined,
        paymentStatus,
    });

    return res
        .status(200)
        .json(new ApiResponse(200, result, "Registrations"));
});

const getRegistration = asyncHandler(async (req, res) => {
    const registration = await findRegistrationById(req.params.id);

    if (!registration) {
        throw new ApiError(404, "Registration not found");
    }

    return res
        .status(200)
        .json(new ApiResponse(200, registration, "Registration"));
});

const reviewRegistration = asyncHandler(async (req, res) => {
    const paymentStatus = resolvePaymentStatus(req.body?.paymentStatus);

    if (paymentStatus === null) {
        throw new ApiError(400, "Unknown payment status");
    }

    const status = text(req.body?.status).toUpperCase() || undefined;

    if (status && !["REGISTERED", "CANCELLED"].includes(status)) {
        throw new ApiError(400, "Status must be REGISTERED or CANCELLED");
    }

    if (!paymentStatus && !status) {
        throw new ApiError(400, "Nothing to update");
    }

    const updated = await setRegistrationReview(req.params.id, {
        paymentStatus,
        status,
    });

    if (!updated) {
        throw new ApiError(404, "Registration not found");
    }

    return res
        .status(200)
        .json(new ApiResponse(200, updated, "Registration updated"));
});

const exportRegistrations = asyncHandler(async (req, res) => {
    const paymentStatus = resolvePaymentStatus(req.query.paymentStatus);

    if (paymentStatus === null) {
        throw new ApiError(400, "Unknown payment status filter");
    }

    const rows = await findRegistrationsForExport({
        ...readListParams(req),
        eventTitle: text(req.query.event) || undefined,
        paymentStatus,
    });

    return sendCsv(
        res,
        timestampedName("registrations"),
        toCsv(REGISTRATION_COLUMNS, rows)
    );
});

/* ============================================================
   MERCH ORDERS
   ============================================================ */

const MERCH_COLUMNS = [
    { key: "createdAt", header: "Ordered At", map: (o) => o.createdAt?.toISOString() },
    { key: "orderCode", header: "Order Code" },
    { key: "fullName", header: "Name" },
    { key: "email", header: "Email" },
    { key: "phone", header: "Phone" },
    { key: "college", header: "College" },
    { key: "rollNo", header: "Roll No" },
    { key: "item", header: "Item", map: (o) => o.item?.label },
    { key: "size", header: "Size" },
    { key: "quantity", header: "Qty" },
    { key: "unitPrice", header: "Unit Price" },
    { key: "totalAmount", header: "Total" },
    {
        key: "reference",
        header: "UPI Reference",
        map: (o) => o.payment?.reference || "",
    },
    { key: "paymentStatus", header: "Payment" },
    { key: "status", header: "Status" },
    {
        key: "verifiedAt",
        header: "Verified At",
        map: (o) => o.verification?.verifiedAt?.toISOString() || "",
    },
    {
        key: "note",
        header: "Note",
        map: (o) => o.verification?.note || "",
    },
];

const VENDOR_COLUMNS = [
    { key: "label", header: "Item", map: (r) => r._id.label },
    { key: "size", header: "Size", map: (r) => r._id.size },
    { key: "verifiedQty", header: "Verified Qty" },
    { key: "totalQty", header: "Total Qty (incl. unverified)" },
    { key: "orders", header: "Orders" },
    { key: "revenue", header: "Verified Revenue" },
];

const readMerchFilters = (req) => {
    const paymentStatus = resolvePaymentStatus(req.query.paymentStatus);

    if (paymentStatus === null) {
        throw new ApiError(400, "Unknown payment status filter");
    }

    const size = text(req.query.size).toUpperCase() || undefined;

    if (size && !MERCH_SIZES.includes(size)) {
        throw new ApiError(400, "Unknown size filter");
    }

    return {
        ...readListParams(req),
        itemId: text(req.query.itemId) || undefined,
        size,
        paymentStatus,
    };
};

const listMerchOrders = asyncHandler(async (req, res) => {
    const result = await findMerchOrders(readMerchFilters(req));

    return res.status(200).json(
        new ApiResponse(
            200,
            { ...result, items: result.orders },
            "Merch orders"
        )
    );
});

const getMerchOrder = asyncHandler(async (req, res) => {
    const order = await findMerchOrderById(req.params.id);

    if (!order) {
        throw new ApiError(404, "Order not found");
    }

    return res.status(200).json(new ApiResponse(200, order, "Order"));
});

/**
 * GET /api/admin/merch-orders/:id/proof-url
 *
 * Minted per request rather than included in the list response: the URL
 * is short-lived, and generating one for every row would mean most of
 * them expire unused while still handing out live links to every proof
 * on the page.
 */
const getMerchProofUrl = asyncHandler(async (req, res) => {
    const order = await findMerchOrderById(req.params.id);

    if (!order) {
        throw new ApiError(404, "Order not found");
    }

    if (!isCloudinaryConfigured()) {
        throw new ApiError(
            503,
            "Cloudinary is not configured on the server"
        );
    }

    const publicId = order.payment?.proof?.publicId;

    if (!publicId) {
        throw new ApiError(404, "This order has no payment proof");
    }

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                url: buildSignedProofUrl(publicId),
                format: order.payment.proof.format,
                bytes: order.payment.proof.bytes,
            },
            "Signed proof URL"
        )
    );
});

const reviewMerchOrder = asyncHandler(async (req, res) => {
    const paymentStatus = resolvePaymentStatus(req.body?.paymentStatus);

    if (!paymentStatus) {
        throw new ApiError(
            400,
            "paymentStatus must be verified, unverified or rejected"
        );
    }

    const order = await findMerchOrderById(req.params.id);

    if (!order) {
        throw new ApiError(404, "Order not found");
    }

    const wasVerified = order.paymentStatus === "PAID";

    const updated = await setMerchOrderVerification(req.params.id, {
        paymentStatus,
        verifiedBy: null,
        note: text(req.body?.note),
    });

    /* The order confirmation email promises the buyer they will be told
       once the payment is verified, so this is where that promise is
       kept. Only on the PENDING/FAILED -> PAID transition, so
       re-saving a note does not re-notify. Not awaited, matching the
       rest of the codebase: the decision is already persisted. */
    if (paymentStatus === "PAID" && !wasVerified) {
        sendMerchOrderVerifiedEmail(updated.email, {
            fullName: updated.fullName,
            orderCode: updated.orderCode,
            itemLabel: updated.item.label,
            size: updated.size,
            quantity: updated.quantity,
            totalAmount: updated.totalAmount,
        })
            .then(() => {
                console.log(
                    `Verification email sent to ${updated.email} for ${updated.orderCode}`
                );
            })
            .catch((error) => {
                console.error(
                    "Failed to send verification email:",
                    error.message
                );
            });
    }

    return res
        .status(200)
        .json(new ApiResponse(200, updated, "Order updated"));
});

const exportMerchOrders = asyncHandler(async (req, res) => {
    const rows = await findMerchOrdersForExport(readMerchFilters(req));

    return sendCsv(
        res,
        timestampedName("merch-orders"),
        toCsv(MERCH_COLUMNS, rows)
    );
});

/**
 * GET /api/admin/merch-orders/export/vendor
 * Quantities per item and size - the sheet actually read to the vendor.
 */
const exportVendorSummary = asyncHandler(async (req, res) => {
    const rows = await summariseMerchOrdersForVendor();

    return sendCsv(
        res,
        timestampedName("vendor-summary"),
        toCsv(VENDOR_COLUMNS, rows)
    );
});

/* ============================================================
   PASSES
   ============================================================ */

const PASS_COLUMNS = [
    {
        key: "createdAt",
        header: "Booked At",
        map: (p) => p.createdAt?.toISOString(),
    },
    { key: "passCode", header: "Pass Code" },
    { key: "pass", header: "Pass", map: (p) => p.pass?.label },
    { key: "family", header: "Type", map: (p) => p.pass?.family },
    {
        key: "stay",
        header: "Stay",
        map: (p) =>
            p.includesStay ? `Yes (${p.nights} night(s))` : "No",
    },
    { key: "memberCount", header: "Members" },
    { key: "memberBand", header: "Group Band" },
    {
        key: "memberNames",
        header: "Member Names",
        map: (p) => p.members?.map((m) => m.name).join("; "),
    },
    {
        key: "memberGenders",
        header: "Member Genders",
        map: (p) =>
            p.members?.map((m) => `${m.name}: ${m.gender}`).join("; "),
    },
    {
        key: "male",
        header: "Male",
        map: (p) =>
            p.members?.filter((m) => m.gender === "MALE").length ?? 0,
    },
    {
        key: "female",
        header: "Female",
        map: (p) =>
            p.members?.filter((m) => m.gender === "FEMALE").length ?? 0,
    },
    {
        key: "other",
        header: "Other",
        map: (p) =>
            p.members?.filter((m) => m.gender === "OTHER").length ?? 0,
    },
    { key: "fullName", header: "Booked By" },
    { key: "email", header: "Email" },
    { key: "phone", header: "Phone" },
    { key: "college", header: "College" },
    { key: "rollNo", header: "Roll No" },
    {
        key: "eventsParticipated",
        header: "Events Participated",
        map: (p) => p.eventsParticipated || "",
    },
    {
        key: "referralCode",
        header: "Referral Code",
        map: (p) => p.referralCode || "",
    },
    {
        /* Grouped in fours so it can be read off a screen and compared
           against a physical card. This column is the reason the export is
           sensitive - the file should not be forwarded around. */
        key: "aadhaar",
        header: "Aadhaar",
        map: (p) => formatAadhaar(p.aadhaar),
    },
    { key: "pricePerPerson", header: "Price Per Person" },
    { key: "totalAmount", header: "Total" },
    {
        key: "reference",
        header: "UPI Reference",
        map: (p) => p.payment?.reference || "",
    },
    { key: "paymentStatus", header: "Payment" },
    { key: "status", header: "Status" },
    {
        key: "verifiedAt",
        header: "Verified At",
        map: (p) => p.verification?.verifiedAt?.toISOString() || "",
    },
    {
        key: "note",
        header: "Note",
        map: (p) => p.verification?.note || "",
    },
];

const STAY_COLUMNS = [
    { key: "label", header: "Pass", map: (r) => r._id.label },
    { key: "nights", header: "Nights", map: (r) => r._id.nights },
    { key: "gender", header: "Gender", map: (r) => r._id.gender },
    { key: "people", header: "People" },
];

const readPassFilters = (req) => {
    const paymentStatus = resolvePaymentStatus(req.query.paymentStatus);

    if (paymentStatus === null) {
        throw new ApiError(400, "Unknown payment status filter");
    }

    const passId = text(req.query.passId) || undefined;

    if (passId && !getPass(passId)) {
        throw new ApiError(400, "Unknown pass filter");
    }

    const family = text(req.query.family).toUpperCase() || undefined;

    if (family && !Object.values(PASS_FAMILIES).includes(family)) {
        throw new ApiError(400, "Unknown pass type filter");
    }

    const gender = text(req.query.gender).toUpperCase() || undefined;

    if (gender && !GENDERS.includes(gender)) {
        throw new ApiError(400, "Unknown gender filter");
    }

    return {
        ...readListParams(req),
        passId,
        family,
        gender,
        paymentStatus,
    };
};

const listPasses = asyncHandler(async (req, res) => {
    const result = await findPassOrders(readPassFilters(req));

    return res.status(200).json(
        new ApiResponse(
            200,
            { ...result, items: result.orders },
            "Passes"
        )
    );
});

const getPassOrder = asyncHandler(async (req, res) => {
    /* Aadhaar included here and only here on the read path: this is the
       detail view an organiser has open while comparing the number to a
       physical card at the gate. The list endpoint deliberately does not
       ship it for twenty-five rows at a time. */
    const order = await findPassOrderById(req.params.id, true);

    if (!order) {
        throw new ApiError(404, "Pass not found");
    }

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                ...order.toObject(),
                aadhaarFormatted: formatAadhaar(order.aadhaar),
            },
            "Pass"
        )
    );
});

/**
 * GET /api/admin/passes/:id/proof-url
 *
 * Minted per request rather than included in the list response: the URL
 * is short-lived, so generating one for every row would mean most of them
 * expire unused while still handing out live links to every proof on the
 * page.
 */
const getPassProofUrl = asyncHandler(async (req, res) => {
    const order = await findPassOrderById(req.params.id);

    if (!order) {
        throw new ApiError(404, "Pass not found");
    }

    if (!isCloudinaryConfigured()) {
        throw new ApiError(
            503,
            "Cloudinary is not configured on the server"
        );
    }

    const publicId = order.payment?.proof?.publicId;

    if (!publicId) {
        throw new ApiError(404, "This pass has no payment proof");
    }

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                url: buildSignedProofUrl(publicId),
                format: order.payment.proof.format,
                bytes: order.payment.proof.bytes,
            },
            "Signed proof URL"
        )
    );
});

const reviewPass = asyncHandler(async (req, res) => {
    const paymentStatus = resolvePaymentStatus(req.body?.paymentStatus);

    if (paymentStatus === null) {
        throw new ApiError(400, "Unknown payment status");
    }

    const status = text(req.body?.status).toUpperCase() || undefined;

    if (
        status &&
        !["PLACED", "CANCELLED", "ISSUED"].includes(status)
    ) {
        throw new ApiError(
            400,
            "Status must be PLACED, CANCELLED or ISSUED"
        );
    }

    if (!paymentStatus && !status) {
        throw new ApiError(400, "Nothing to update");
    }

    const order = await findPassOrderById(req.params.id);

    if (!order) {
        throw new ApiError(404, "Pass not found");
    }

    const wasVerified = order.paymentStatus === "PAID";

    let updated = order;

    /* Payment and status are written by separate calls on purpose: they
       answer different questions ("did they pay" and "did they turn up"),
       and folding them together would let a gate action overwrite the
       payment decision's note and timestamp. */
    if (paymentStatus) {
        updated = await setPassOrderVerification(req.params.id, {
            paymentStatus,
            verifiedBy: null,
            note: text(req.body?.note),
        });
    }

    if (status) {
        updated = await setPassOrderStatus(req.params.id, status);
    }

    /* The booking email promises the buyer they will be told once the
       payment is verified, so this is where that promise is kept. Only on
       the PENDING/FAILED -> PAID transition, so re-saving a note does not
       re-notify. Not awaited, matching the rest of the codebase: the
       decision is already persisted. */
    if (paymentStatus === "PAID" && !wasVerified) {
        sendPassVerifiedEmail(updated.email, {
            fullName: updated.fullName,
            passCode: updated.passCode,
            passLabel: updated.pass.label,
            memberCount: updated.memberCount,
            members: updated.members,
            totalAmount: updated.totalAmount,
            includesStay: updated.includesStay,
            nights: updated.nights,
        })
            .then(() => {
                console.log(
                    `Pass verification email sent to ${updated.email} for ${updated.passCode}`
                );
            })
            .catch((error) => {
                console.error(
                    "Failed to send pass verification email:",
                    error.message
                );
            });
    }

    return res
        .status(200)
        .json(new ApiResponse(200, updated, "Pass updated"));
});

const exportPasses = asyncHandler(async (req, res) => {
    const rows = await findPassOrdersForExport(readPassFilters(req));

    return sendCsv(
        res,
        timestampedName("passes"),
        toCsv(PASS_COLUMNS, rows)
    );
});

/**
 * GET /api/admin/passes/export/stay
 *
 * Head count by gender for every pass that includes stay - the sheet used
 * to decide how many mattresses go in which hall. Verified payments only.
 */
const exportStaySummary = asyncHandler(async (req, res) => {
    const rows = await summarisePassStay();

    return sendCsv(
        res,
        timestampedName("stay-summary"),
        toCsv(STAY_COLUMNS, rows)
    );
});

export {
    adminLogin,
    adminLogout,
    getAdminSession,
    getAdminSummary,
    getAdminFilters,
    listRegistrations,
    getRegistration,
    reviewRegistration,
    exportRegistrations,
    listMerchOrders,
    getMerchOrder,
    getMerchProofUrl,
    reviewMerchOrder,
    exportMerchOrders,
    exportVendorSummary,
    listPasses,
    getPassOrder,
    getPassProofUrl,
    reviewPass,
    exportPasses,
    exportStaySummary,
};
