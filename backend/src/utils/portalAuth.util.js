import jwt from "jsonwebtoken";

const PORTAL_COOKIE_NAME = "campusPortalToken";

/* 4h, lowered from 12h.
 *
 * This token is NOT in an httpOnly cookie - it cannot be, because a cookie is
 * shared by every tab in a browser profile and that collapsed two portal logins
 * into one session (see the comment in portalAuth.middleware.js). It lives in
 * sessionStorage instead, which is per-tab but readable by any script on the
 * origin, so its lifetime is the window in which a stolen copy stays useful.
 *
 * 12h covered a full working day, which means a token lifted in the morning was
 * still valid that night. 4h is still longer than any single portal session
 * anyone actually sits through - reviewing submissions or filing a task takes
 * minutes - and sessionStorage is already discarded when the tab closes, so
 * shortening this mostly costs a re-login to someone who left a tab open all
 * day. That is a fair trade for cutting the replay window by two thirds.
 *
 * Still env-overridable via PORTAL_TOKEN_EXPIRY if it needs raising mid-event.
 */
const DEFAULT_EXPIRY = "4h";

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

/* Only the CLEAR helper remains. Portal sessions are no longer stored in a
   cookie: a cookie is shared by every tab in a browser profile, so two portal
   users signed in side by side overwrote each other and each tab sent whichever
   session logged in last. The token is now returned to the client and kept in
   per-tab sessionStorage.

   This is still needed to delete cookies written by the previous scheme, so an
   old browser-wide session cannot silently authenticate a tab. */
const clearPortalCookie = (res) => res.clearCookie(PORTAL_COOKIE_NAME, buildPortalCookieOptions());

export {
    PORTAL_COOKIE_NAME,
    validatePortalAuthConfig,
    signPortalToken,
    verifyPortalToken,
    clearPortalCookie,
};
