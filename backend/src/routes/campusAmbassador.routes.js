import { Router } from "express";
import { protect } from "../middlewares/auth.middleware.js";
import { requirePortal, requireCoordinator, requireAmbassador } from "../middlewares/portalAuth.middleware.js";
import {
    apply, getApplication, activate, portalLogin, portalLogout, portalMe, leaderboard,
    getAmbassadorTasks, acceptTask, submitTask, listAmbassadors, createTask,
    listCoordinatorTasks, listSubmissions, reviewSubmission,
} from "../controllers/campusAmbassador.controller.js";

const router = Router();

router.post("/apply", protect, apply);
router.get("/application", protect, getApplication);
router.post("/activate", protect, activate);

router.post("/portal/login", portalLogin);
router.post("/portal/logout", portalLogout);
router.get("/portal/me", requirePortal, portalMe);
router.get("/leaderboard", requirePortal, leaderboard);

router.get("/tasks", requirePortal, requireAmbassador, getAmbassadorTasks);
router.patch("/tasks/:assignmentId/accept", requirePortal, requireAmbassador, acceptTask);
router.post("/tasks/:assignmentId/submit", requirePortal, requireAmbassador, submitTask);

router.get("/coordinator/ambassadors", requirePortal, requireCoordinator, listAmbassadors);
router.post("/coordinator/tasks", requirePortal, requireCoordinator, createTask);
router.get("/coordinator/tasks", requirePortal, requireCoordinator, listCoordinatorTasks);
router.get("/coordinator/submissions", requirePortal, requireCoordinator, listSubmissions);
router.patch("/coordinator/submissions/:assignmentId", requirePortal, requireCoordinator, reviewSubmission);

export default router;
