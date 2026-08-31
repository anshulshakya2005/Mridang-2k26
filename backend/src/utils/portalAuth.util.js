import jwt from "jsonwebtoken";

const PORTAL_COOKIE_NAME = "campusPortalToken";
const DEFAULT_EXPIRY = "12h";
const DEFAULT_EXPIRY_MS = 12 * 60 * 60 * 1000;

const getPortalSecret = () => {
    if (process.env.PORTAL_TOKEN_SECRET) return process.env.PORTAL_TOKEN_SECRET;
    if (process.env.NODE_ENV === "production") {
        throw new Error("PORTAL_TOKEN_SECRET must be set in production");
    }
    return process.env.ACCESS_TOKEN_SECRET;
};

const validatePortalAuthConfig = () => {
    if (!getPortalSecret()) {
        throw new Error("PORTAL_TOKEN_SECRET or ACCESS_TOKEN_SECRET is not set");
    }
};

const portalExpiry = () => process.env.PORTAL_TOKEN_EXPIRY || DEFAULT_EXPIRY;

const portalExpiryMs = () => {
    const value = portalExpiry();
    const match = typeof value === "string" && value.trim().match(/^(\d+)\s*(ms|s|m|h|d)$/i);
    if (!match) return DEFAULT_EXPIRY_MS;
    const units = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
    return Number(match[1]) * units[match[2].toLowerCase()];
};

const buildPortalCookieOptions = () => {
    const sameSite = process.env.COOKIE_SAME_SITE || "lax";
    const secure = sameSite === "none" || process.env.NODE_ENV === "production" || process.env.COOKIE_SECURE === "true";
    return { httpOnly: true, secure, sameSite, path: "/" };
};

const signPortalToken = (account) => {
    const secret = getPortalSecret();
    if (!secret) throw new Error("PORTAL_TOKEN_SECRET or ACCESS_TOKEN_SECRET is not set");
    return jwt.sign(
        { id: account._id.toString(), scope: "campus-portal", role: account.role },
        secret,
        { expiresIn: portalExpiry() }
    );
};

const verifyPortalToken = (token) => {
    const secret = getPortalSecret();
    if (!token || !secret) return null;
    try {
        const payload = jwt.verify(token, secret);
        return payload?.scope === "campus-portal" ? payload : null;
    } catch {
        return null;
    }
};

const setPortalCookie = (res, token) => res.cookie(PORTAL_COOKIE_NAME, token, {
    ...buildPortalCookieOptions(),
    maxAge: portalExpiryMs(),
});

const clearPortalCookie = (res) => res.clearCookie(PORTAL_COOKIE_NAME, buildPortalCookieOptions());

export {
    PORTAL_COOKIE_NAME,
    validatePortalAuthConfig,
    signPortalToken,
    verifyPortalToken,
    setPortalCookie,
    clearPortalCookie,
};
