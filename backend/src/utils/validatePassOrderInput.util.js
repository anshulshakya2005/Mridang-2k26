import {
    GENDERS,
    EVENTS_PARTICIPATED_OPTIONS,
    MAX_MEMBERS,
    getPass,
    resolveMemberBand,
} from "../config/passCatalogue.js";

import {
    normaliseAadhaar,
    getAadhaarError,
} from "./aadhaar.util.js";

import { text } from "./text.util.js";

/*
 * A UPI reference (UTR) is 12 digits in practice, but banks and apps
 * label it inconsistently and some PSPs issue alphanumeric references,
 * so the range is deliberately loose - just enough to reject a stray
 * word or a pasted paragraph. Same values as
 * validateMerchOrderInput.util.js.
 */
const MIN_REFERENCE_LENGTH = 6;
const MAX_REFERENCE_LENGTH = 40;
const REFERENCE_PATTERN = /^[A-Za-z0-9-]+$/;

const MIN_MEMBER_NAME_LENGTH = 2;
const MAX_MEMBER_NAME_LENGTH = 80;

/* Same rules as the event registration form. */
const MAX_REFERRAL_CODE_LENGTH = 40;
const REFERRAL_CODE_PATTERN = /^[A-Za-z0-9._-]+$/;

/**
 * Validates the pass purchase body.
 *
 * Deliberately does NOT validate price, per-person rate, group-size
 * band, pass label, or the buyer's name/email/phone/college/rollNo:
 * prices and bands come from config/passCatalogue.js and the contact
 * fields come from the authenticated user, so none of them are read from
 * the client and there is nothing here to check. In particular, a
 * client-sent `band` or `pricePerPerson` is ignored outright rather than
 * validated - accepting either would let a party of two claim the 8-10
 * rate.
 *
 * Returns an array of human-readable messages - empty means valid.
 */
const validatePassOrderInput = (body = {}) => {
    const errors = [];

    /* `text`, not `?.trim()`: optional chaining guards null/undefined but
       not a wrong TYPE, so a body like {"passId": 123} used to throw a
       TypeError out of this validator and surface as a 500. */
    const passId = text(body.passId);
    const proofPublicId = text(body.proofPublicId);
    const paymentReference = text(body.paymentReference);

    if (!passId) {
        errors.push("Pass is required");
    } else if (!getPass(passId)) {
        errors.push("Unknown pass");
    }

    /* One Aadhaar per booking, for the person booking. Checked with the
       Verhoeff checksum rather than just a length test, so a transposed
       digit is caught here instead of at the gate, where the number on
       file would match nobody. */
    const aadhaarError = getAadhaarError(normaliseAadhaar(body.aadhaar));

    if (aadhaarError) {
        errors.push(aadhaarError);
    }

    /* Head count first, because the members array is checked against it.
       Number("") is 0 and Number(null) is 0, so the empty cases are
       caught explicitly before the numeric checks. */
    const rawCount = body.memberCount;
    const memberCount = Number(rawCount);

    let isCountUsable = false;

    if (rawCount === undefined || rawCount === null || rawCount === "") {
        errors.push("Number of members is required");
    } else if (
        Number.isNaN(memberCount) ||
        !Number.isInteger(memberCount)
    ) {
        errors.push("Number of members must be a whole number");
    } else if (memberCount < 1) {
        errors.push("There must be at least one member");
    } else if (memberCount > MAX_MEMBERS) {
        errors.push(
            `A single pass covers at most ${MAX_MEMBERS} members. Please place a second order for the rest.`
        );
    } else if (!resolveMemberBand(memberCount)) {
        /* Unreachable while the bands cover 1..MAX_MEMBERS contiguously,
           which the catalogue guarantees. Kept so that a future gap in
           the band table fails loudly here instead of silently pricing
           at null further downstream. */
        errors.push("No group size band covers that many members");
    } else {
        isCountUsable = true;
    }

    if (!Array.isArray(body.members)) {
        errors.push("Member details are required");
    } else if (body.members.length === 0) {
        errors.push("At least one member's details are required");
    } else if (body.members.length > MAX_MEMBERS) {
        errors.push(
            `At most ${MAX_MEMBERS} members can be listed on one pass`
        );
    } else {
        /* Only compared once the count itself is valid - otherwise a
           typo'd count produces two errors describing the same mistake
           and the first one shown is the less helpful of the two. */
        if (isCountUsable && body.members.length !== memberCount) {
            errors.push(
                `Please enter details for all ${memberCount} members`
            );
        }

        body.members.forEach((member, index) => {
            const position = index + 1;
            const name = text(member?.name);
            const gender = text(member?.gender).toUpperCase();

            if (!name) {
                errors.push(`Name is required for member ${position}`);
            } else if (name.length < MIN_MEMBER_NAME_LENGTH) {
                errors.push(
                    `Name for member ${position} is too short`
                );
            } else if (name.length > MAX_MEMBER_NAME_LENGTH) {
                errors.push(
                    `Name for member ${position} must be at most ${MAX_MEMBER_NAME_LENGTH} characters`
                );
            }

            if (!gender) {
                errors.push(`Gender is required for member ${position}`);
            } else if (!GENDERS.includes(gender)) {
                errors.push(
                    `Gender for member ${position} must be one of ${GENDERS.join(
                        ", "
                    )}`
                );
            }
        });
    }

    /* Optional. Checkout does not ask for a UTR - the uploaded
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

    /* Optional referral code. Issued informally, so the only checks are a
       length cap and a conservative character set - enough to reject a
       pasted paragraph without rejecting a legitimate code. Deliberately
       NOT matched against the ambassador list: a typo must not block a
       paid order. */
    const referralCode = body.referralCode?.trim();

    if (!referralCode) {
        // Nothing to validate.
    } else if (referralCode.length > MAX_REFERRAL_CODE_LENGTH) {
        errors.push(
            `Referral code must be at most ${MAX_REFERRAL_CODE_LENGTH} characters`
        );
    } else if (!REFERRAL_CODE_PATTERN.test(referralCode)) {
        errors.push(
            "Referral code may only contain letters, numbers, dots, underscores and hyphens"
        );
    }

    /* Mandatory, and restricted to the shared bucket list so a direct API
       call cannot store an arbitrary string in a field the admin view
       counts. */
    const eventsParticipated = body.eventsParticipated?.trim();

    if (!eventsParticipated) {
        errors.push("Number of events participated in is required");
    } else if (!EVENTS_PARTICIPATED_OPTIONS.includes(eventsParticipated)) {
        errors.push(
            `Number of events participated in must be one of ${EVENTS_PARTICIPATED_OPTIONS.join(
                ", "
            )}`
        );
    }

    return errors;
};

export { validatePassOrderInput };
