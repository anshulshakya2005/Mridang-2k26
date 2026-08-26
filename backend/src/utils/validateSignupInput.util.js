const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const PHONE_PATTERN = /^\d{10}$/;
const MIN_PASSWORD_LENGTH = 8;

/**
 * Validates the raw signup form body.
 * Returns an array of human-readable error messages - empty
 * array means the input is valid.
 */
const validateSignupInput = (body = {}) => {
    const errors = [];

    const fullName = body.fullName?.trim();
    const rollNo = body.rollNo?.trim();
    const college = body.college?.trim();
    const email = body.email?.trim();
    const phone = body.phone?.trim();
    const password = body.password;
    const confirmPassword = body.confirmPassword;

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
    }

    if (!confirmPassword) {
        errors.push("Confirm password is required");
    } else if (password && password !== confirmPassword) {
        errors.push("Password and confirm password do not match");
    }

    return errors;
};

export { validateSignupInput };
