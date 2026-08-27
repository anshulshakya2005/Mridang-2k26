const MAX_MESSAGE_LENGTH = 600;

/**
 * Validates the event registration form body. Deliberately
 * does NOT validate email/phone/college/rollNo - those are
 * always taken from the authenticated user, never from the
 * client, so there is nothing to validate here.
 */
const validateEventRegistrationInput = (body = {}) => {
    const errors = [];

    const eventTitle = body.eventTitle?.trim();
    const firstName = body.firstName?.trim();
    const lastName = body.lastName?.trim();
    const numberOfMembers = Number(body.numberOfMembers);
    const performanceLink = body.performanceLink?.trim();
    const message = body.message;

    if (!eventTitle) {
        errors.push("Event title is required");
    }

    if (!firstName) {
        errors.push("First name is required");
    }

    if (!lastName) {
        errors.push("Last name is required");
    }

    if (!body.numberOfMembers || Number.isNaN(numberOfMembers)) {
        errors.push("Number of members is required");
    } else if (numberOfMembers < 1) {
        errors.push("Number of members must be at least 1");
    }

    if (performanceLink) {
        try {
            new URL(performanceLink);
        } catch {
            errors.push("Performance link must be a valid URL");
        }
    }

    if (message && message.length > MAX_MESSAGE_LENGTH) {
        errors.push(
            `Message must be at most ${MAX_MESSAGE_LENGTH} characters`
        );
    }

    return errors;
};

export { validateEventRegistrationInput };
