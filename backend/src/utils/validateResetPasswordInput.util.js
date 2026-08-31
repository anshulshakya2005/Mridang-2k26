import { rawString } from "./text.util.js";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

/**
 * Validates the new-password payload of the reset flow.
 * Returns an array of human-readable error messages - empty
 * array means the input is valid. Mirrors the shape and the
 * password rules of validateSignupInput so both flows enforce
 * exactly the same policy.
 */
const validateResetPasswordInput = (body = {}) => {
    const errors = [];

    /* Type-checked, not trimmed: see validateSignupInput. A non-string
       password has an undefined `.length`, which made the minimum-length
       rule below silently pass. */
    const password = rawString(body.password);
    const confirmPassword = rawString(body.confirmPassword);

    if (!password) {
        errors.push("Password is required");
    } else if (password.length < MIN_PASSWORD_LENGTH) {
        errors.push(
            `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
        );
    } else if (password.length > MAX_PASSWORD_LENGTH) {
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

export { validateResetPasswordInput };
