import crypto from "crypto";

import jwt from "jsonwebtoken";

/*
 * Admin authentication, backed by plain environment variables rather
 * than a User document.
 *
 * Deliberately a SEPARATE session from the public one:
 *   - its own secret (ADMIN_TOKEN_SECRET), so a stolen or forged user
 *     access token can never be replayed against /api/admin
 *   - its own cookie name, so logging out of the shop does not end an
 *     organiser's dashboard session and vice versa
 *   - the token carries no user id, only `scope: "admin"`, because
 *     there is no User row behind it
 *
 * user.model has a `role` field, but it is intentionally NOT used here:
 * with credentials in env, nobody can grant themselves admin by
 * editing a database document.
 */

const ADMIN_COOKIE_NAME = "adminAccessToken";

const DEFAULT_EXPIRY = "8h";

// Mirrors the 8h default above. Used for the cookie's maxAge, which
// takes milliseconds and has to be given explicitly.
const DEFAULT_EXPIRY_MS = 8 * 60 * 60 * 1000;

const isAdminConfigured = () => {
    return Boolean(
        process.env.ADMIN_USERNAME &&
            process.env.ADMIN_PASSWORD &&
            process.env.ADMIN_TOKEN_SECRET
    );
};

/**
 * Constant-time string comparison.
 *
 * A plain `===` short-circuits on the first differing character, so the
 * time it takes leaks how much of the value was correct. Nobody is
 * likely to mount a timing attack on a fest dashboard, but this costs
 * nothing and removes the question.
 *
 * Hashing the two inputs first keeps timingSafeEqual usable: it throws
 * when the buffers differ in length, which would itself leak the
 * password's length.
 */
const safeEqual = (a = "", b = "") => {
    const digestA = crypto.createHash("sha256").update(String(a)).digest();
    const digestB = crypto.createHash("sha256").update(String(b)).digest();

    return crypto.timingSafeEqual(digestA, digestB);
};

/**
 * Checks a username/password pair against the environment.
 * Returns false rather than throwing, so the caller decides the
 * response - and both branches look identical from outside.
 */
const verifyAdminCredentials = (username, password) => {
    if (!isAdminConfigured()) {
        return false;
    }

    // Both are always compared, so a wrong username costs the same as a
    // wrong password.
    const usernameOk = safeEqual(
        username || "",
        process.env.ADMIN_USERNAME
    );

    const passwordOk = safeEqual(
        password || "",
        process.env.ADMIN_PASSWORD
    );

    return usernameOk && passwordOk;
};

const signAdminToken = () => {
    return jwt.sign(
        {
            scope: "admin",
            username: process.env.ADMIN_USERNAME,
        },
        process.env.ADMIN_TOKEN_SECRET,
        {
            expiresIn: process.env.ADMIN_TOKEN_EXPIRY || DEFAULT_EXPIRY,
        }
    );
};

/**
 * Verifies an admin token. Returns the payload, or null for anything
 * invalid - wrong secret, expired, or a token that verifies but is not
 * actually an admin token (e.g. a user access token signed with a
 * different secret would fail earlier, but the scope check makes the
 * intent explicit).
 */
const verifyAdminToken = (token) => {
    if (!token || !process.env.ADMIN_TOKEN_SECRET) {
        return null;
    }

    try {
        const payload = jwt.verify(
            token,
            process.env.ADMIN_TOKEN_SECRET
        );

        if (payload?.scope !== "admin") {
            return null;
        }

        return payload;
    } catch {
        return null;
    }
};

/*
 * Cookie flags follow the same reasoning as authCookies.util.js:
 * sameSite "none" is required when the dashboard (Vercel) and the API
 * (Render) sit on different domains, and browsers only accept
 * sameSite:none alongside secure:true.
 *
 * Read at call time, not module load, so the values cannot be captured
 * before dotenv has run.
 */
const buildAdminCookieOptions = () => {
    const sameSite = process.env.COOKIE_SAME_SITE || "lax";

    const secure =
        sameSite === "none" ||
        process.env.NODE_ENV === "production" ||
        process.env.COOKIE_SECURE === "true";

    return {
        httpOnly: true,
        secure,
        sameSite,
        path: "/",
    };
};

const setAdminCookie = (res, token) => {
    res.cookie(ADMIN_COOKIE_NAME, token, {
        ...buildAdminCookieOptions(),
        maxAge: DEFAULT_EXPIRY_MS,
    });
};

const clearAdminCookie = (res) => {
    res.clearCookie(ADMIN_COOKIE_NAME, buildAdminCookieOptions());
};

export {
    ADMIN_COOKIE_NAME,
    isAdminConfigured,
    verifyAdminCredentials,
    signAdminToken,
    verifyAdminToken,
    setAdminCookie,
    clearAdminCookie,
};
