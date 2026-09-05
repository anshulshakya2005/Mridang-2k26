import { text } from "./text.util.js";

const MAX_MESSAGE_LENGTH = 600;
const MAX_NAME_LENGTH = 80;
const MAX_LINK_LENGTH = 500;

/* A team big enough to need more than this is an organiser conversation,
   not a form submission. Unbounded input here previously let a direct
   API call store numberOfMembers: 1e9. */
const MAX_MEMBERS = 50;

/**
 * Accepts only http and https.
 *
 * `new URL()` alone is not enough: it happily parses "javascript:alert(1)"
 * and "data:text/html,..." as valid URLs. This value is rendered as a
 * link in the admin dashboard, so the scheme has to be constrained here.
 * Same check as validHttpUrl in campusAmbassador.controller.js.
 */
const isHttpUrl = (value) => {
    try {
        const url = new URL(value);

        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
};

/*
 * Referral codes are optional and issued informally, so the only checks
 * are a length cap and a conservative character set - enough to reject a
 * pasted paragraph without rejecting a legitimate code.
 */
const MAX_REFERRAL_CODE_LENGTH = 40;
const REFERRAL_CODE_PATTERN = /^[A-Za-z0-9._-]+$/;

/**
 * Validates the event registration form body. Deliberately
 * does NOT validate email/phone/college/rollNo - those are
 * always taken from the authenticated user, never from the
 * client, so there is nothing to validate here.
 *
 * Team events require teamName; individual events require
 * firstName and lastName. The frontend determines which to send
 * based on the event's `requiresTeamName` flag.
 *
 * Fields go through `text` rather than `?.trim()`: optional chaining
 * does not guard against a wrong type, so {"eventTitle": 99} used to
 * throw a TypeError out of this function and surface as a 500.
 */
const validateEventRegistrationInput = (body = {}) => {
    const errors = [];

    const eventTitle = text(body.eventTitle);
    const teamName = text(body.teamName);
    const firstName = text(body.firstName);
    const lastName = text(body.lastName);
    const middleName = text(body.middleName);
    const performanceLink = text(body.performanceLink);
    const message = text(body.message);

    const rawCount = body.numberOfMembers;
    const numberOfMembers = Number(rawCount);

    if (!eventTitle) {
        errors.push("Event title is required");
    } else if (eventTitle.length > MAX_NAME_LENGTH) {
        errors.push(
            `Event title must be at most ${MAX_NAME_LENGTH} characters`
        );
    }

    // Either teamName OR (firstName + lastName) must be present
    const hasTeamName = !!teamName;
    const hasIndividualName = !!firstName && !!lastName;

    if (!hasTeamName && !hasIndividualName) {
        errors.push("Either team name or participant name (first and last) is required");
    }

    if (teamName && teamName.length > MAX_NAME_LENGTH) {
        errors.push(
            `Team name must be at most ${MAX_NAME_LENGTH} characters`
        );
    }

    if (firstName && firstName.length > MAX_NAME_LENGTH) {
        errors.push(
            `First name must be at most ${MAX_NAME_LENGTH} characters`
        );
    }

    if (lastName && lastName.length > MAX_NAME_LENGTH) {
        errors.push(
            `Last name must be at most ${MAX_NAME_LENGTH} characters`
        );
    }

    if (middleName.length > MAX_NAME_LENGTH) {
        errors.push(
            `Middle name must be at most ${MAX_NAME_LENGTH} characters`
        );
    }

    /* Number("") and Number(null) are both 0, so the empty cases are
       caught explicitly before the numeric checks. Mirrors the shape
       validateMerchOrderInput already uses for quantity. */
    if (rawCount === undefined || rawCount === null || rawCount === "") {
        errors.push("Number of members is required");
    } else if (
        Number.isNaN(numberOfMembers) ||
        !Number.isInteger(numberOfMembers)
    ) {
        errors.push("Number of members must be a whole number");
    } else if (numberOfMembers < 1) {
        errors.push("Number of members must be at least 1");
    } else if (numberOfMembers > MAX_MEMBERS) {
        errors.push(
            `Number of members must be at most ${MAX_MEMBERS}`
        );
    }

    if (performanceLink) {
        if (performanceLink.length > MAX_LINK_LENGTH) {
            errors.push(
                `Performance link must be at most ${MAX_LINK_LENGTH} characters`
            );
        } else if (!isHttpUrl(performanceLink)) {
            errors.push(
                "Performance link must be a valid http or https URL"
            );
        }
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
        errors.push(
            `Message must be at most ${MAX_MESSAGE_LENGTH} characters`
        );
    }

    // Optional: only checked when something was actually entered.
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

    return errors;
};

export { validateEventRegistrationInput };
