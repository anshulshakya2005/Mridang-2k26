import { asyncHandler } from "./asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { PortalAccount } from "../models/portalAccount.model.js";
import { PORTAL_COOKIE_NAME, verifyPortalToken } from "../utils/portalAuth.util.js";

const requirePortal = asyncHandler(async (req, res, next) => {
    const bearer = req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.slice(7).trim()
        : null;
    const token = req.cookies?.[PORTAL_COOKIE_NAME] || bearer;
    const payload = verifyPortalToken(token);
    if (!payload?.id) throw new ApiError(401, "Portal authentication required");

    const account = await PortalAccount.findById(payload.id);
    if (!account || !account.active) throw new ApiError(401, "Portal account is inactive or no longer exists");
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
