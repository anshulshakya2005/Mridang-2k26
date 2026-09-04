import { EventRegistration } from "../models/eventRegistration.model.js";

const createRegistration = async (data) => {
    return EventRegistration.create(data);
};

const findByUserAndEvent = async (userId, eventTitle) => {
    return EventRegistration.findOne({
        user: userId,
        eventTitle,
    }).collation({
        locale: "en",
        strength: 2,
    });
};

const countByEvent = async (eventTitle) => {
    return EventRegistration.countDocuments({
        eventTitle,
    }).collation({
        locale: "en",
        strength: 2,
    });
};

const findByUser = async (userId) => {
    return EventRegistration.find({ user: userId }).sort({
        createdAt: -1,
    });
};

/* ============================================================
   ADMIN QUERIES
   ============================================================ */

const findRegistrationById = async (registrationId) => {
    return EventRegistration.findById(registrationId);
};

/**
 * Distinct event titles actually present in the data, used to build the
 * dashboard's event filter.
 *
 * Read from the registrations rather than a hardcoded list because the
 * events themselves live on the frontend - there is no Event
 * collection - so this is the only place that knows what people have
 * really signed up for.
 */
const distinctEventTitles = async () => {
    const titles = await EventRegistration.distinct("eventTitle");

    return titles.filter(Boolean).sort((a, b) => a.localeCompare(b));
};

/**
 * Filtered, paginated listing for the admin dashboard. Mirrors the
 * shape of findMerchOrders so both tables can share one UI.
 *
 * The event match uses the same collation as the unique index
 * (strength 2, i.e. case-insensitive), so filtering by "star night"
 * finds registrations stored as "STAR-NIGHT". Without it the filter
 * would silently return nothing for the wrong casing.
 */
const findRegistrations = async ({
    eventTitle,
    paymentStatus,
    status,
    search,
    page = 1,
    limit = 25,
} = {}) => {
    const filter = {};

    if (eventTitle) {
        filter.eventTitle = eventTitle;
    }

    if (paymentStatus) {
        filter.paymentStatus = paymentStatus;
    }

    if (status) {
        filter.status = status;
    }

    /* Free-text search across the fields an organiser would actually
       have to hand - a name, an email, a phone number or a roll no.
       Escaped before being used as a regex so a stray "(" or "*" in the
       box cannot throw or turn into an expensive pattern. */
    if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const rx = new RegExp(escaped, "i");

        filter.$or = [
            { teamName: rx },
            { firstName: rx },
            { lastName: rx },
            { email: rx },
            { phone: rx },
            { rollNo: rx },
            { college: rx },
        ];
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 25));
    const skip = (safePage - 1) * safeLimit;

    const query = EventRegistration.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit);

    const countQuery = EventRegistration.countDocuments(filter);

    if (eventTitle) {
        query.collation({ locale: "en", strength: 2 });
        countQuery.collation({ locale: "en", strength: 2 });
    }

    const [items, total] = await Promise.all([query, countQuery]);

    return {
        items,
        total,
        page: safePage,
        limit: safeLimit,
        pages: Math.ceil(total / safeLimit) || 1,
    };
};

/**
 * Same filter as findRegistrations but unpaginated, for CSV export.
 * Capped so a runaway export cannot try to stream the whole collection
 * into memory at once.
 */
const findRegistrationsForExport = async (filters = {}) => {
    const { items } = await findRegistrations({
        ...filters,
        page: 1,
        limit: 200,
    });

    return items;
};

/**
 * Records an organiser's payment decision on a registration.
 * `status` is optional so the same call can also cancel a registration.
 */
const setRegistrationReview = async (
    registrationId,
    { paymentStatus, status }
) => {
    const update = {};

    if (paymentStatus) {
        update.paymentStatus = paymentStatus;
    }

    if (status) {
        update.status = status;
    }

    return EventRegistration.findByIdAndUpdate(registrationId, update, {
        returnDocument: "after",
        runValidators: true,
    });
};

/**
 * Registration counts grouped by event, for the dashboard summary.
 */
const countRegistrationsByEvent = async () => {
    return EventRegistration.aggregate([
        {
            $group: {
                _id: "$eventTitle",
                total: { $sum: 1 },
                verified: {
                    $sum: {
                        $cond: [
                            { $eq: ["$paymentStatus", "PAID"] },
                            1,
                            0,
                        ],
                    },
                },
            },
        },
        { $sort: { total: -1 } },
    ]);
};

export {
    createRegistration,
    findByUserAndEvent,
    countByEvent,
    findByUser,
    findRegistrationById,
    distinctEventTitles,
    findRegistrations,
    findRegistrationsForExport,
    setRegistrationReview,
    countRegistrationsByEvent,
};
