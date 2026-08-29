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
} from "../controllers/admin.controller.js";

import { requireAdmin } from "../middlewares/adminAuth.middleware.js";

const router = Router();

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

export default router;
