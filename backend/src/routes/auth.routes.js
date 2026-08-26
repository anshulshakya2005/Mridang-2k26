import { Router } from "express";

import {
    initiateSignup,
    resendSignupOtp,
    verifySignupOtp,
} from "../controllers/signup.controller.js";

import {
    login,
    refreshSession,
    logout,
    getMe,
} from "../controllers/auth.controller.js";

import { protect } from "../middlewares/auth.middleware.js";

const router =
    Router();

router.post(
    "/signup/initiate",
    initiateSignup
);

router.post(
    "/signup/resend-otp",
    resendSignupOtp
);

router.post(
    "/signup/verify",
    verifySignupOtp
);

router.post(
    "/login",
    login
);

router.post(
    "/refresh",
    refreshSession
);

router.post(
    "/logout",
    protect,
    logout
);

router.get(
    "/me",
    protect,
    getMe
);

export default router;