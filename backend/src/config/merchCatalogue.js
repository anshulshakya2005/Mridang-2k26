/*
 * Merchandise catalogue - the SERVER-SIDE source of truth for prices.
 *
 * The client never sends a price. It sends only { itemId, size,
 * quantity }, and the order controller resolves the amount from this
 * file. Trusting a client-sent price would let anyone buy a shirt for
 * one rupee by editing the request.
 *
 * Item ids and labels intentionally match the `merchItems` array in
 * frontend/src/components/merch.jsx, and the size codes match the keys
 * of OFFICIAL_MERCH_DETAILS.sizes there, so nothing in the UI has to
 * change.
 *
 * Prices are per item AND per size. Right now all five items share the
 * same size/price table because the frontend has them all pointing at
 * one details object - override `sizes` on any individual item below
 * once the real per-item prices are known.
 */

const MERCH_SIZES = ["S", "M", "L", "XL", "XXL"];

// Shared table for the t-shirt line. Mirrors the values currently in
// merch.jsx so the displayed price and the charged price agree.
const TSHIRT_SIZES = {
    S: { name: "Small", price: 359 },
    M: { name: "Medium", price: 369 },
    L: { name: "Large", price: 379 },
    XL: { name: "Extra Large", price: 389 },
    XXL: { name: "Double XL", price: 399 },
};

/*
 * Labels are placeholders ("Item 1"..."Item 5") until the real product
 * names are decided. They MUST stay in sync with the `label` values in
 * frontend/src/components/merch.jsx: this side is what gets snapshotted
 * onto the order and printed in the confirmation email and the admin
 * view, so a mismatch would show the buyer one name and the organiser
 * another.
 */
const MERCH_CATALOGUE = {
    "main-shirt": {
        label: "Item 1",
        sizes: TSHIRT_SIZES,
    },

    "right-mid": {
        label: "Item 2",
        sizes: TSHIRT_SIZES,
    },

    "right-bottom": {
        label: "Item 3",
        sizes: TSHIRT_SIZES,
    },

    "left-bottom": {
        label: "Item 4",
        sizes: TSHIRT_SIZES,
    },

    "left-mid": {
        label: "Item 5",
        sizes: TSHIRT_SIZES,
    },
};

// Guards against an order for more stock than a single person could
// plausibly collect at the fest pickup desk.
const MAX_QUANTITY_PER_ORDER = 5;

const getMerchItem = (itemId) => {
    if (!itemId) {
        return null;
    }

    return MERCH_CATALOGUE[itemId] || null;
};

/*
 * Product photos live in Cloudinary at
 * mridang/merch-catalogue/<itemId>, matching the item ids below.
 *
 * They are NOT referenced from the frontend bundle because Vite hashes
 * asset filenames at build time (img1.png -> img1-D4t3l-eF.png), so the
 * backend has no stable path and it changes on every rebuild.
 *
 * TO REPLACE ARTWORK: upload to Cloudinary with the public id set to
 * exactly `mridang/merch-catalogue/<itemId>` and overwrite enabled. The
 * public id is what this file derives the URL from, so keeping it
 * identical means no code change - and getting it wrong silently breaks
 * the image in the order confirmation email.
 *
 * The transformation is what makes these usable in an email: the
 * originals are 227KB-984KB, and w_320/f_auto/q_auto delivers roughly
 * 19-62KB instead. Public "upload" delivery type, unlike payment
 * proofs, because an email client cannot sign a URL.
 */
const MERCH_IMAGE_FOLDER = "mridang/merch-catalogue";
const MERCH_IMAGE_TRANSFORM = "f_auto,q_auto,w_320";

const getMerchImageUrl = (itemId) => {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;

    if (!cloudName || !getMerchItem(itemId)) {
        return null;
    }

    return `https://res.cloudinary.com/${cloudName}/image/upload/${MERCH_IMAGE_TRANSFORM}/${MERCH_IMAGE_FOLDER}/${itemId}`;
};

/**
 * Public URL of the merch page, used for the "check out more" link in
 * the order confirmation email.
 *
 * Falls back to the first entry of CLIENT_URL - which is already the
 * comma-separated list of allowed frontend origins - so this keeps
 * working if PUBLIC_SITE_URL is not set.
 */
const getMerchPageUrl = () => {
    const configured =
        process.env.PUBLIC_SITE_URL ||
        (process.env.CLIENT_URL || "").split(",")[0].trim();

    if (!configured) {
        return null;
    }

    return `${configured.replace(/\/+$/, "")}/merch`;
};

/**
 * Resolves the unit price for an item/size pair.
 * Returns null when either the item or the size is unknown, so the
 * caller can reject rather than silently charging zero.
 */
const getMerchPrice = (itemId, size) => {
    const item = getMerchItem(itemId);

    if (!item) {
        return null;
    }

    const sizeEntry = item.sizes[size];

    if (!sizeEntry) {
        return null;
    }

    return sizeEntry.price;
};

/**
 * Catalogue shaped for the public GET endpoint, so the frontend can
 * render prices from the same source that charges for them instead of
 * keeping its own copy that could drift.
 */
const getPublicCatalogue = () => {
    return Object.entries(MERCH_CATALOGUE).map(([itemId, item]) => ({
        itemId,
        label: item.label,
        sizes: MERCH_SIZES.filter((size) => item.sizes[size]).map(
            (size) => ({
                size,
                name: item.sizes[size].name,
                price: item.sizes[size].price,
            })
        ),
    }));
};

export {
    MERCH_SIZES,
    MAX_QUANTITY_PER_ORDER,
    getMerchItem,
    getMerchPrice,
    getMerchImageUrl,
    getMerchPageUrl,
    getPublicCatalogue,
};
