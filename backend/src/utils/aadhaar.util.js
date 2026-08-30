/*
 * Aadhaar number handling for pass bookings.
 *
 * Collected once per purchase, for the person booking, so organisers have
 * one government ID to check at the gate. NOT collected per member - the
 * member list is names and genders only.
 *
 * TREAT THE VALUE AS SENSITIVE. It must never be logged, never included
 * in an email, and never returned to a buyer in full. maskAadhaar below
 * is what goes anywhere a full number is not strictly required; only the
 * admin dashboard sees all twelve digits, because whoever is standing at
 * the gate has to compare them against a physical card.
 */

/*
 * Aadhaar's twelfth digit is a Verhoeff check digit, so a single mistyped
 * or transposed digit is detectable. Validating it is the difference
 * between rejecting "1234 5678 9012" at the form and discovering at the
 * gate that the number on file matches nobody.
 *
 * The two tables below are the Verhoeff dihedral-group multiplication
 * table and its permutation table. They are fixed constants of the
 * algorithm, not something tuned for Aadhaar.
 */
const D_TABLE = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
    [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
    [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
    [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
    [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
    [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
    [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
    [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
    [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const P_TABLE = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
    [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
    [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
    [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
    [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
    [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
    [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

const INV_TABLE = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

const AADHAAR_LENGTH = 12;

/**
 * Strips the spaces and hyphens people naturally type, so "1234 5678
 * 9012" and "1234-5678-9012" become the same stored value.
 *
 * Returns "" for anything that is not a string, so callers get a
 * predictable type rather than null or undefined leaking onward.
 */
const normaliseAadhaar = (value) => {
    if (typeof value !== "string") {
        return "";
    }

    return value.replace(/[\s-]/g, "");
};

/** Verhoeff checksum over the full twelve digits. */
const hasValidChecksum = (digits) => {
    let checksum = 0;

    // Processed right to left, which is what the algorithm specifies.
    const reversed = digits.split("").reverse();

    reversed.forEach((character, index) => {
        checksum =
            D_TABLE[checksum][P_TABLE[index % 8][Number(character)]];
    });

    return checksum === 0;
};

/**
 * Computes the twelfth digit for a given first eleven.
 *
 * Not used by the booking flow - it exists so the checksum logic can be
 * exercised by round-tripping (generate, then validate) instead of
 * hardcoding real Aadhaar numbers into a test, which would mean putting
 * live PII in the repository.
 */
const computeCheckDigit = (elevenDigits) => {
    let checksum = 0;

    const reversed = elevenDigits.split("").reverse();

    reversed.forEach((character, index) => {
        checksum =
            D_TABLE[checksum][
                P_TABLE[(index + 1) % 8][Number(character)]
            ];
    });

    return String(INV_TABLE[checksum]);
};

/**
 * Validates a normalised Aadhaar number.
 *
 * Returns a human-readable reason, or null when it is valid, so the
 * caller can surface the specific problem rather than a blanket
 * "invalid Aadhaar".
 */
const getAadhaarError = (digits) => {
    if (!digits) {
        return "Aadhaar number is required";
    }

    if (!/^\d+$/.test(digits)) {
        return "Aadhaar number must contain digits only";
    }

    if (digits.length !== AADHAAR_LENGTH) {
        return `Aadhaar number must be ${AADHAAR_LENGTH} digits`;
    }

    /* UIDAI never issues a number beginning with 0 or 1, which is what
       makes "0000 0000 0000" and "1111 1111 1111" recognisably fake
       before the checksum is even considered. */
    if (digits[0] === "0" || digits[0] === "1") {
        return "Aadhaar number cannot start with 0 or 1";
    }

    /* Verhoeff cannot reject a repeated digit: "9999 9999 9999" passes
       the checksum cleanly, which is a property of the algorithm rather
       than a bug. Since no real Aadhaar is twelve of the same digit, it
       is worth rejecting explicitly - otherwise the laziest possible fake
       is the one that gets through. */
    if (/^(\d)\1{11}$/.test(digits)) {
        return "That Aadhaar number is not valid - please re-check the digits";
    }

    if (!hasValidChecksum(digits)) {
        return "That Aadhaar number is not valid - please re-check the digits";
    }

    return null;
};

const isValidAadhaar = (digits) => getAadhaarError(digits) === null;

/**
 * "XXXX XXXX 9012" - the form used everywhere except the admin detail
 * view, so a full number is not sitting in a buyer's browser or in an
 * API response that did not need it.
 */
const maskAadhaar = (digits) => {
    const normalised = normaliseAadhaar(digits);

    if (normalised.length !== AADHAAR_LENGTH) {
        return "";
    }

    return `XXXX XXXX ${normalised.slice(-4)}`;
};

/** "1234 5678 9012" - grouped for reading, for the admin view only. */
const formatAadhaar = (digits) => {
    const normalised = normaliseAadhaar(digits);

    if (normalised.length !== AADHAAR_LENGTH) {
        return normalised;
    }

    return normalised.replace(/(\d{4})(?=\d)/g, "$1 ");
};

export {
    AADHAAR_LENGTH,
    normaliseAadhaar,
    getAadhaarError,
    isValidAadhaar,
    computeCheckDigit,
    maskAadhaar,
    formatAadhaar,
};
