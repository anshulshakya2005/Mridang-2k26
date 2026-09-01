import {
    MERCH_SIZES,
    MAX_QUANTITY_PER_ORDER,
} from "../config/merchCatalogue.js";

import { text } from "./text.util.js";

/*
 * A UPI reference (UTR) is 12 digits in practice, but banks and apps
 * label it inconsistently and some PSPs issue alphanumeric references,
 * so the range is kept deliberately loose - just enough to reject a
 * stray word or a pasted paragraph.
 */
const MIN_REFERENCE_LENGTH = 6;
const MAX_REFERENCE_LENGTH = 40;
const REFERENCE_PATTERN = /^[A-Za-z0-9-]+$/;

/**
 * Validates the merch order body.
 *
 * Deliberately does NOT validate price, item label, buyer name, email,
 * phone, college or rollNo: prices come from config/merchCatalogue.js
 * and the contact fields come from the authenticated user, so none of
 * them are read from the client and there is nothing here to check.
 *
 * Returns an array of human-readable messages - empty means valid.
 */
const validateMerchOrderInput = (body = {}) => {
    const errors = [];

    /* `text`, not `?.trim()`: optional chaining guards null/undefined but
       not a wrong TYPE, so a body like {"itemId": 123} used to throw a
       TypeError out of this validator and surface as a 500. */
    const itemId = text(body.itemId);
    const size = text(body.size);
    const quantity = Number(body.quantity);
    const paymentReference = text(body.paymentReference);
    const proofPublicId = text(body.proofPublicId);

    if (!itemId) {
        errors.push("Item is required");
    }

    if (!size) {
        errors.push("Size is required");
    } else if (!MERCH_SIZES.includes(size)) {
        errors.push(`Size must be one of ${MERCH_SIZES.join(", ")}`);
    }

    if (body.quantity === undefined || body.quantity === null || body.quantity === "") {
        errors.push("Quantity is required");
    } else if (Number.isNaN(quantity) || !Number.isInteger(quantity)) {
        errors.push("Quantity must be a whole number");
    } else if (quantity < 1) {
        errors.push("Quantity must be at least 1");
    } else if (quantity > MAX_QUANTITY_PER_ORDER) {
        errors.push(
            `Quantity must be at most ${MAX_QUANTITY_PER_ORDER}`
        );
    }

    /* Optional. Checkout no longer asks for a UTR - the uploaded
       screenshot is the proof of payment and its content hash is what
       prevents reuse. The format is still checked when one IS sent, so
       an organiser filling it in later cannot paste rubbish. */
    if (!paymentReference) {
        // Nothing to validate.
    } else if (paymentReference.length < MIN_REFERENCE_LENGTH) {
        errors.push(
            `Payment reference must be at least ${MIN_REFERENCE_LENGTH} characters`
        );
    } else if (paymentReference.length > MAX_REFERENCE_LENGTH) {
        errors.push(
            `Payment reference must be at most ${MAX_REFERENCE_LENGTH} characters`
        );
    } else if (!REFERENCE_PATTERN.test(paymentReference)) {
        errors.push(
            "Payment reference may only contain letters, numbers and hyphens"
        );
    }

    if (!proofPublicId) {
        errors.push("Payment proof is required");
    }

    return errors;
};

export { validateMerchOrderInput };
