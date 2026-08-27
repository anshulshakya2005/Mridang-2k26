import { Router } from "express";

import {
    registerForEvent,
    getEventRegistrationCount,
} from "../controllers/eventRegistration.controller.js";

import { protect } from "../middlewares/auth.middleware.js";

const router = Router();

router.post(
    "/",
    protect,
    registerForEvent
);

router.get(
    "/count/:eventTitle",
    protect,
    getEventRegistrationCount
);

export default router;
