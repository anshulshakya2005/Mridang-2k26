import { asyncHandler } from "./asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";

import {
    ADMIN_COOKIE_NAME,
    isAdminConfigured,
    verifyAdminToken,
} from "../utils/adminAuth.util.js";

/**
 * Gate for every /api/admin route except login.
 *
 * Reads the admin cookie first and falls back to a Bearer header, the
 * same order `protect` uses - the cookie covers the dashboard, the
 * header makes the endpoints testable and scriptable.
 *
 * Note this checks a DIFFERENT cookie and a DIFFERENT secret than
 * `protect`. A logged-in buyer's access token gets no further here than
 * an anonymous request does.
 */
const requireAdmin = asyncHandler(async (req, res, next) => {
    if (!isAdminConfigured()) {
        throw new ApiError(
            503,
            "Admin access is not configured on the server"
        );
    }

    const bearer = req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.slice(7)
        : null;

    const token = req.cookies?.[ADMIN_COOKIE_NAME] || bearer;

    const payload = verifyAdminToken(token);

    if (!payload) {
        throw new ApiError(401, "Admin authentication required");
    }

    req.admin = { username: payload.username };

    return next();
});

export { requireAdmin };
