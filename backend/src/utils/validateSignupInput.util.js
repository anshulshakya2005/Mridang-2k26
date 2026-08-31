import { text, rawString } from "./text.util.js";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const PHONE_PATTERN = /^\d{10}$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

/**
 * Validates the raw signup form body.
 * Returns an array of human-readable error messages - empty
 * array means the input is valid.
 *
 * Every field goes through `text`/`rawString` rather than `?.trim()`:
 * optional chaining does not guard against a wrong TYPE, so a body like
 * {"email": 123} used to throw a TypeError out of this function and
 * surface as a 500 instead of a 400.
 */
const validateSignupInput = (body = {}) => {
    const errors = [];

    const fullName = text(body.fullName);
    const rollNo = text(body.rollNo);
    const college = text(body.college);
    const email = text(body.email);
    const phone = text(body.phone);

    /* rawString, not text: a password may legitimately begin or end
       with a space, so it must not be trimmed. The type check still
       matters - a numeric password has an undefined `.length`, and
       `undefined < 8` is false, so the minimum-length rule below used
       to silently not apply. */
    const password = rawString(body.password);
    const confirmPassword = rawString(body.confirmPassword);

    if (!fullName) {
        errors.push("Full name is required");
    }

    if (!rollNo) {
        errors.push("College roll no. is required");
    }

    if (!college) {
        errors.push("College name is required");
    }

    if (!email) {
        errors.push("Email is required");
    } else if (!EMAIL_PATTERN.test(email)) {
        errors.push("Email is invalid");
    }

    if (!phone) {
        errors.push("Phone no. is required");
    } else if (!PHONE_PATTERN.test(phone)) {
        errors.push("Phone no. must be exactly 10 digits");
    }

    if (!password) {
        errors.push("Password is required");
    } else if (password.length < MIN_PASSWORD_LENGTH) {
        errors.push(
            `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
        );
    } else if (password.length > MAX_PASSWORD_LENGTH) {
        /* Upper bound as well as lower: bcrypt.hash runs on an
           unauthenticated request, so an unbounded password is free CPU
           for an attacker. bcrypt also only reads the first 72 bytes,
           making anything beyond this cap meaningless anyway. */
        errors.push(
            `Password must be at most ${MAX_PASSWORD_LENGTH} characters`
        );
    }

    if (!confirmPassword) {
        errors.push("Confirm password is required");
    } else if (password && password !== confirmPassword) {
        errors.push("Password and confirm password do not match");
    }

    return errors;
};

export { validateSignupInput };
