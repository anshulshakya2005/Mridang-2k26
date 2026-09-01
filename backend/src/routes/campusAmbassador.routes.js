import { Router } from "express";
import { protect } from "../middlewares/auth.middleware.js";
import { requirePortal, requireCoordinator, requireAmbassador } from "../middlewares/portalAuth.middleware.js";
import {
    apply, getApplication, activate, portalLogin, portalLogout, portalMe, leaderboard,
    changePortalPassword, resetPortalPassword,
    getAmbassadorTasks, submitTask, createSubmissionUploadSignature,
    listOpenTasks, claimOpenTask, listAmbassadors, listAmbassadorProgress,
    createTask, listCoordinatorTasks, listCoordinatorOpenTasks, listSubmissions,
    reviewSubmission,
} from "../controllers/campusAmbassador.controller.js";

const router = Router();

router.post("/apply", protect, apply);
router.get("/application", protect, getApplication);
router.post("/activate", protect, activate);

router.post("/portal/login", portalLogin);
router.post("/portal/logout", portalLogout);

/* Changing a known password needs the portal session; resetting a
   FORGOTTEN one cannot, so it is gated on the site session instead - the
   portal account is linked to a site User, and that account already has
   an email-OTP reset flow to lean on. */
router.post("/portal/change-password", requirePortal, changePortalPassword);
router.post("/portal/reset-password", protect, resetPortalPassword);
router.get("/portal/me", requirePortal, portalMe);
router.get("/leaderboard", requirePortal, leaderboard);

router.get("/tasks", requirePortal, requireAmbassador, getAmbassadorTasks);
router.post("/tasks/:assignmentId/submit", requirePortal, requireAmbassador, submitTask);
/* Signs a direct browser-to-Cloudinary upload; the file never reaches this API. */
router.post("/tasks/upload-signature", requirePortal, requireAmbassador, createSubmissionUploadSignature);

/* Open pool: any active ambassador can browse and claim. Registered before the
   coordinator routes purely for readability; the paths do not overlap. */
router.get("/open-tasks", requirePortal, requireAmbassador, listOpenTasks);
router.post("/open-tasks/:taskId/claim", requirePortal, requireAmbassador, claimOpenTask);

router.get("/coordinator/ambassadors", requirePortal, requireCoordinator, listAmbassadors);
router.get("/coordinator/ambassador-progress", requirePortal, requireCoordinator, listAmbassadorProgress);
router.get("/coordinator/open-tasks", requirePortal, requireCoordinator, listCoordinatorOpenTasks);
router.post("/coordinator/tasks", requirePortal, requireCoordinator, createTask);
router.get("/coordinator/tasks", requirePortal, requireCoordinator, listCoordinatorTasks);
router.get("/coordinator/submissions", requirePortal, requireCoordinator, listSubmissions);
router.patch("/coordinator/submissions/:assignmentId", requirePortal, requireCoordinator, reviewSubmission);

export default router;
