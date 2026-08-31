import { asyncHandler } from "./asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { PortalAccount } from "../models/portalAccount.model.js";
import { verifyPortalToken } from "../utils/portalAuth.util.js";

/* ── Portal sessions are BEARER ONLY, deliberately ──────────────────
   This used to accept the portal token from a cookie, and preferred the cookie
   over the Authorization header. Cookies are scoped to the BROWSER, not to the
   tab, so with two portal users signed in to two tabs of the same Chrome profile
   there was only ever ONE portal session: whichever login happened last
   overwrote the cookie, and both tabs then sent that identity.

   The result looked like a data leak. An ambassador's tab would render the
   coordinator dashboard, and one ambassador could see another's tasks — not
   because any query was unscoped (every handler filters on
   req.portalAccount._id), but because the request genuinely arrived carrying the
   other account's session.

   A cookie cannot be made per-tab, so the token now travels in the
   Authorization header and the client keeps it in sessionStorage, which IS
   per-tab. Cookie support is removed rather than kept as a fallback: a lingering
   cookie from a previous session would silently restore exactly the behaviour
   above in any tab that had no token of its own. */
const requirePortal = asyncHandler(async (req, res, next) => {
    const token = req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.slice(7).trim()
        : null;
    const payload = verifyPortalToken(token);
    if (!payload?.id) throw new ApiError(401, "Portal authentication required");

    const account = await PortalAccount.findById(payload.id);
    if (!account || !account.active) throw new ApiError(401, "Portal account is inactive or no longer exists");

    /* The role is re-read from the database on every request rather than trusted
       from the token, so an admin demoting an account takes effect immediately
       instead of at token expiry. */
    if (payload.role && payload.role !== account.role) {
        throw new ApiError(401, "Portal session is no longer valid");
    }

    req.portalAccount = account;
    return next();
});

const requireCoordinator = (req, res, next) => {
    if (req.portalAccount?.role !== "COORDINATOR") return next(new ApiError(403, "Coordinator access required"));
    return next();
};

const requireAmbassador = (req, res, next) => {
    if (req.portalAccount?.role !== "AMBASSADOR") return next(new ApiError(403, "Ambassador access required"));
    return next();
};

export { requirePortal, requireCoordinator, requireAmbassador };
