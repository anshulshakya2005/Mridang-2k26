import { randomInt } from "node:crypto";

import bcrypt from "bcrypt";

const OTP_CHARSET = "0123456789";

/**
 * Generates a numeric OTP of the given length.
 *
 * randomInt from node:crypto, NOT Math.random. This used to use Math.random with a
 * comment claiming the codes were "not a security token" - which was true
 * of the signup flow it was written for, and false the moment
 * passwordReset.controller.js started calling it. There the OTP is the
 * ONLY credential authorising a password change, so it is precisely a
 * security token.
 *
 * Math.random is xorshift128+: fast and statistically well distributed,
 * but its internal state is recoverable from a sample of its outputs. An
 * attacker can harvest that sample legitimately by requesting codes for
 * an address they control, then predict the code issued for someone
 * else's reset. randomInt draws from the platform CSPRNG and is
 * additionally free of modulo bias, which a hand-rolled
 * randomBytes-and-modulo would not be.
 *
 * Imported by name from "node:crypto" rather than as a bare `crypto`
 * default: the node: prefix makes the builtin explicit, and taking only
 * randomInt avoids shadowing the global `crypto` (WebCrypto), which has
 * no randomInt and would fail confusingly if it ever won the binding.
 *
 * Same reasoning as the order codes in merchOrder.repository.js.
 */
const generateOtp = (length = 6) => {
    let otp = "";

    for (let i = 0; i < length; i++) {
        const index = randomInt(
            0,
            OTP_CHARSET.length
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
