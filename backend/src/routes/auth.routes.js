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

import {
    initiatePasswordReset,
    resendPasswordResetOtp,
    verifyPasswordResetOtp,
    resetPassword,
} from "../controllers/passwordReset.controller.js";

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
    "/forgot-password/initiate",
    initiatePasswordReset
);

router.post(
    "/forgot-password/resend-otp",
    resendPasswordResetOtp
);

router.post(
    "/forgot-password/verify-otp",
    verifyPasswordResetOtp
);

router.post(
    "/forgot-password/reset",
    resetPassword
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