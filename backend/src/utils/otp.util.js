import bcrypt from "bcrypt";

const OTP_CHARSET = "0123456789";

/**
 * Generates a numeric OTP of the given length using a
 * cryptographically-uninteresting but sufficiently random
 * source (Math.random is fine here - short-lived, low-value
 * codes, not a security token).
 */
const generateOtp = (length = 4) => {
    let otp = "";

    for (let i = 0; i < length; i++) {
        const index = Math.floor(
            Math.random() * OTP_CHARSET.length
        );

        otp += OTP_CHARSET[index];
    }

    return otp;
};

const hashOtp = async (otp) => {
    return bcrypt.hash(otp, 10);
};

const compareOtp = async (otp, otpHash) => {
    if (!otp || !otpHash) {
        return false;
    }

    return bcrypt.compare(otp, otpHash);
};

export {
    generateOtp,
    hashOtp,
    compareOtp,
};
