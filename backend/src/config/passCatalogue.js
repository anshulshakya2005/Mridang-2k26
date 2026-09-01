/*
 * Pass catalogue - the SERVER-SIDE source of truth for pass prices.
 *
 * The client never sends a price, and never sends a group-size band
 * either. It sends only { passId, memberCount, members[] }, and this
 * file resolves the rate. Trusting a client-sent band would be the
 * loophole: posting { band: "8-10", memberCount: 2 } would buy a party
 * of two the ten-person discount.
 *
 * Ids are the day names rather than day numbers, so an admin CSV column
 * reads "prarambh-stay" instead of "day1-stay" and needs no lookup
 * table. Kebab-case matches config/merchCatalogue.js, which already
 * uses "main-shirt", "right-mid" and so on.
 *
 * Nothing may sort on the id string: alphabetically jashan < junoon <
 * prarambh, which is day 3, 2, 1 - backwards. Every entry therefore
 * carries an explicit `order`, and that is the only sort key used.
 *
 * Mirrors frontend/src/components/pass.jsx. The labels here are what
 * get snapshotted onto an order and printed in emails and the admin
 * view, so a mismatch would show the buyer one name and the organiser
 * another.
 */

/*
 * Two families, priced by the same rule - a per-person rate.
 *
 * DAY passes have one flat rate whatever the group size. COMPOSITE
 * passes have a tier table, because the page advertises a cheaper
 * per-head price for bigger groups.
 */
const PASS_FAMILIES = {
    DAY: "DAY",
    COMPOSITE: "COMPOSITE",
};

const GENDERS = ["MALE", "FEMALE", "OTHER"];

/*
 * Answers allowed for "how many events have you participated in" at pass
 * checkout.
 *
 * Fixed buckets rather than a free-text number so the responses stay
 * countable in the admin dashboard, and "3+" collapses the long tail.
 * Starts at 1: buying a pass implies taking part, so a zero option was
 * never a meaningful answer here.
 *
 * Defined here because the model, the validator and the checkout form all
 * need the SAME list - duplicating it would let the dropdown drift out of
 * step with what the server accepts.
 */
const EVENTS_PARTICIPATED_OPTIONS = ["1", "2", "3+"];

/*
 * Ten is the ceiling because the composite tiers stop at 8-10. A larger
 * group has no advertised rate, so it places two orders rather than
 * being silently charged the 8-10 price for fifteen people.
 */
const MAX_MEMBERS = 10;

/*
 * Group-size bands for composite passes.
 *
 * The checkout popup offers exactly the counts inside the band the buyer
 * already picked on the card - click "5-7" and you choose 5, 6 or 7 -
 * so the price shown on the card is always the price charged. That is a
 * UI affordance only; resolveMemberBand below is what actually decides,
 * from the count alone.
 */
const MEMBER_BANDS = [
    { band: "1-2", min: 1, max: 2 },
    { band: "3-4", min: 3, max: 4 },
    { band: "5-7", min: 5, max: 7 },
    { band: "8-10", min: 8, max: 10 },
];

const PASS_CATALOGUE = {
    "prarambh-no-stay": {
        order: 1,
        family: PASS_FAMILIES.DAY,
        label: "Day-1 PRARAMBH - Full Day",
        day: 1,
        dayName: "PRARAMBH",
        includesStay: false,
        nights: 0,
        pricePerPerson: 299,
    },

    "prarambh-stay": {
        order: 2,
        family: PASS_FAMILIES.DAY,
        label: "Day-1 PRARAMBH - Full Day with Stay",
        day: 1,
        dayName: "PRARAMBH",
        includesStay: true,
        nights: 1,
        pricePerPerson: 469,
    },

    "junoon-no-stay": {
        order: 3,
        family: PASS_FAMILIES.DAY,
        label: "Day-2 JUNOON - Full Day",
        day: 2,
        dayName: "JUNOON",
        includesStay: false,
        nights: 0,
        pricePerPerson: 299,
    },

    "junoon-stay": {
        order: 4,
        family: PASS_FAMILIES.DAY,
        label: "Day-2 JUNOON - Full Day with Stay",
        day: 2,
        dayName: "JUNOON",
        includesStay: true,
        nights: 1,
        pricePerPerson: 469,
    },

    "jashan-no-stay": {
        order: 5,
        family: PASS_FAMILIES.DAY,
        label: "Day-3 JASHAN - Full Day",
        day: 3,
        dayName: "JASHAN",
        includesStay: false,
        nights: 0,
        pricePerPerson: 499,
    },

    "jashan-stay": {
        order: 6,
        family: PASS_FAMILIES.DAY,
        label: "Day-3 JASHAN - Full Day with Stay",
        day: 3,
        dayName: "JASHAN",
        includesStay: true,
        nights: 1,
        pricePerPerson: 679,
    },

    /*
     * Composite ids stay structural - those cards carry no themed name,
     * just "3-DAYS PASS" and the 3D/3N watermark.
     */
    "composite-3d": {
        order: 7,
        family: PASS_FAMILIES.COMPOSITE,
        label: "3-Days Pass",
        day: null,
        dayName: null,
        includesStay: true,
        nights: 3,
        tiers: {
            "1-2": 1399,
            "3-4": 1349,
            "5-7": 1299,
            "8-10": 1249,
        },
    },

    "composite-4d": {
        order: 8,
        family: PASS_FAMILIES.COMPOSITE,
        label: "4-Days Pass",
        day: null,
        dayName: null,
        includesStay: true,
        nights: 4,
        tiers: {
            "1-2": 1999,
            "3-4": 1949,
            "5-7": 1899,
            "8-10": 1799,
        },
    },
};

const getPass = (passId) => {
    if (!passId) {
        return null;
    }

    return PASS_CATALOGUE[passId] || null;
};

/**
 * Which band a head count falls into.
 *
 * This is the authoritative answer. The band is never read from the
 * request body - it is derived here and then stored on the order, so the
 * record and the amount charged can never disagree.
 *
 * Returns null for a count outside 1..MAX_MEMBERS so callers reject
 * rather than falling through to a default rate.
 */
const resolveMemberBand = (memberCount) => {
    if (!Number.isInteger(memberCount)) {
        return null;
    }

    const match = MEMBER_BANDS.find(
        (entry) =>
            memberCount >= entry.min && memberCount <= entry.max
    );

    return match ? match.band : null;
};

/**
 * The per-person rate for a pass at a given head count.
 *
 * Returns null when the pass is unknown, the count is out of range, or
 * a composite pass has no rate configured for the resolved band - so
 * the caller can reject instead of silently charging zero.
 */
const getPassPricePerPerson = (passId, memberCount) => {
    const pass = getPass(passId);

    if (!pass) {
        return null;
    }

    const band = resolveMemberBand(memberCount);

    if (!band) {
        return null;
    }

    // Flat rate: the count still has to be valid, but it does not move
    // the price.
    if (pass.family === PASS_FAMILIES.DAY) {
        return pass.pricePerPerson;
    }

    return pass.tiers[band] ?? null;
};

/**
 * Catalogue shaped for the public GET endpoint.
 *
 * Composite passes expose the exact counts allowed inside each band, so
 * the checkout popup can render its picker without hardcoding the bands
 * a second time and drifting from this file.
 *
 * Sorted on `order`, never on the id - see the note at the top.
 */
const getPublicPassCatalogue = () => {
    return Object.entries(PASS_CATALOGUE)
        .sort(([, a], [, b]) => a.order - b.order)
        .map(([passId, pass]) => {
            const base = {
                passId,
                family: pass.family,
                label: pass.label,
                day: pass.day,
                dayName: pass.dayName,
                includesStay: pass.includesStay,
                nights: pass.nights,
                maxMembers: MAX_MEMBERS,
            };

            if (pass.family === PASS_FAMILIES.DAY) {
                return {
                    ...base,
                    pricePerPerson: pass.pricePerPerson,
                };
            }

            return {
                ...base,
                bands: MEMBER_BANDS.filter(
                    (entry) => pass.tiers[entry.band] !== undefined
                ).map((entry) => ({
                    band: entry.band,
                    pricePerPerson: pass.tiers[entry.band],

                    // e.g. [5, 6, 7] - exactly what the picker offers.
                    counts: Array.from(
                        { length: entry.max - entry.min + 1 },
                        (unused, index) => entry.min + index
                    ),
                })),
            };
        });
};

/**
 * Ids in display order, for admin filter dropdowns.
 */
const getPassIdsInOrder = () => {
    return Object.entries(PASS_CATALOGUE)
        .sort(([, a], [, b]) => a.order - b.order)
        .map(([passId]) => passId);
};

/**
 * Public URL of the accommodation page, for the "see all passes" link in
 * the confirmation email.
 *
 * Falls back to the first entry of CLIENT_URL - already the
 * comma-separated list of allowed frontend origins - so this keeps
 * working if PUBLIC_SITE_URL is not set. Same approach as
 * getMerchPageUrl.
 */
const getPassesPageUrl = () => {
    const configured =
        process.env.PUBLIC_SITE_URL ||
        (process.env.CLIENT_URL || "").split(",")[0].trim();

    if (!configured) {
        return null;
    }

    return `${configured.replace(/\/+$/, "")}/accommodation`;
};

export {
    PASS_FAMILIES,
    GENDERS,
    EVENTS_PARTICIPATED_OPTIONS,
    MAX_MEMBERS,
    MEMBER_BANDS,
    getPass,
    getPassIdsInOrder,
    resolveMemberBand,
    getPassPricePerPerson,
    getPublicPassCatalogue,
    getPassesPageUrl,
};
