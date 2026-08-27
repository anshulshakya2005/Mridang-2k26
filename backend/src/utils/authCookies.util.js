const isProduction =
    process.env.NODE_ENV === "production";

// "lax" works fine when the frontend and backend share the
// same parent domain (e.g. app.mridang.com + api.mridang.com).
// If they end up on entirely different domains, set
// COOKIE_SAME_SITE=none in the environment - browsers require
// `secure: true` whenever sameSite is "none", so that is forced
// below regardless of COOKIE_SECURE.
const sameSite =
    process.env.COOKIE_SAME_SITE || "lax";

const secure =
    sameSite === "none" ||
    isProduction ||
    process.env.COOKIE_SECURE === "true";

const baseCookieOptions = {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
};

export const setAuthCookies = (
    res,
    accessToken,
    refreshToken
) => {
    res.cookie(
        "accessToken",
        accessToken,
        {
            ...baseCookieOptions,
            maxAge: 15 * 60 * 1000,
        }
    );

    res.cookie(
        "refreshToken",
        refreshToken,
        {
            ...baseCookieOptions,
            maxAge:
                7 *
                24 *
                60 *
                60 *
                1000,
        }
    );
};

export const clearAuthCookies = (res) => {
    res.clearCookie(
        "accessToken",
        baseCookieOptions
    );

    res.clearCookie(
        "refreshToken",
        baseCookieOptions
    );
};