import mongoose from "mongoose";
import { Router } from "express";

import {
    adminLogin,
    adminLogout,
    getAdminSession,
    getAdminSummary,
    getAdminFilters,
    listRegistrations,
    getRegistration,
    reviewRegistration,
    exportRegistrations,
    listMerchOrders,
    getMerchOrder,
    getMerchProofUrl,
    reviewMerchOrder,
    exportMerchOrders,
    exportVendorSummary,
    listPasses,
    getPassOrder,
    getPassProofUrl,
    reviewPass,
    exportPasses,
    exportStaySummary,
} from "../controllers/admin.controller.js";

import {
    listApplications,
    reviewApplication,
    createCoordinator,
    listCoordinators,
    listAmbassadorAccounts,
    deletePortalAccount,
} from "../controllers/campusAmbassadorAdmin.controller.js";

import { requireAdmin } from "../middlewares/adminAuth.middleware.js";
import { ApiError } from "../utils/apiError.util.js";

const router = Router();

/* Every ":id" on this router is a Mongo ObjectId. Handed anything else,
   Mongoose throws a CastError from inside findById, which is an
   unexpected error rather than a caller-facing one - so it became a 500
   where a 400 belongs (and, before the error handler was tightened, it
   also echoed back the internal model name).

   router.param runs once per matched ":id" for the whole router, so this
   is enforced in one place instead of being re-added to each of the
   eight handlers that take one. */
router.param("id", (req, res, next, id) => {
    if (!mongoose.isValidObjectId(id)) {
        return next(new ApiError(400, "Invalid id"));
    }

    return next();
});

/* Login is the ONLY route without requireAdmin - everything below it is
   gated. Logout is gated too, so it can only clear a session that
   actually exists. */
router.post("/login", adminLogin);

router.post("/logout", requireAdmin, adminLogout);
router.get("/me", requireAdmin, getAdminSession);

router.get("/summary", requireAdmin, getAdminSummary);
router.get("/filters", requireAdmin, getAdminFilters);

/* ── Registrations ──
   The /export path is declared BEFORE /:id. Express matches in order,
   so with the reverse order "export" would be captured as an :id and
   the download would 404 as a missing registration. */
router.get("/registrations/export", requireAdmin, exportRegistrations);
router.get("/registrations", requireAdmin, listRegistrations);
router.get("/registrations/:id", requireAdmin, getRegistration);
router.patch("/registrations/:id", requireAdmin, reviewRegistration);

/* ── Merch orders ──
   Same ordering rule: both export paths come before /:id. */
router.get(
    "/merch-orders/export/vendor",
    requireAdmin,
    exportVendorSummary
);
router.get("/merch-orders/export", requireAdmin, exportMerchOrders);
router.get("/merch-orders", requireAdmin, listMerchOrders);
router.get("/merch-orders/:id", requireAdmin, getMerchOrder);
router.get(
    "/merch-orders/:id/proof-url",
    requireAdmin,
    getMerchProofUrl
);
router.patch("/merch-orders/:id", requireAdmin, reviewMerchOrder);

/* ── Passes ──
   Same ordering rule again: both export paths come before /:id, or
   "export" gets captured as an :id and the download 404s. */
router.get("/passes/export/stay", requireAdmin, exportStaySummary);
router.get("/passes/export", requireAdmin, exportPasses);
router.get("/passes", requireAdmin, listPasses);
router.get("/passes/:id", requireAdmin, getPassOrder);
router.get("/passes/:id/proof-url", requireAdmin, getPassProofUrl);
router.patch("/passes/:id", requireAdmin, reviewPass);

/* ── Campus ambassador administration ── */
router.get("/campus-ambassador/applications", requireAdmin, listApplications);
router.patch("/campus-ambassador/applications/:id", requireAdmin, reviewApplication);
router.post("/campus-ambassador/coordinators", requireAdmin, createCoordinator);
router.get("/campus-ambassador/coordinators", requireAdmin, listCoordinators);
router.get("/campus-ambassador/ambassadors", requireAdmin, listAmbassadorAccounts);
/* Irreversible: removes the portal account and its dependent records. */
router.delete("/campus-ambassador/accounts/:id", requireAdmin, deletePortalAccount);

export default router;
