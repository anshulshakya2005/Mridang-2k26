import bcrypt from "bcrypt";

import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { normalizeEmail } from "../utils/normalizeEmail.util.js";
import { validateSignupInput } from "../utils/validateSignupInput.util.js";
import { generateOtp, hashOtp, compareOtp } from "../utils/otp.util.js";
import { sendOtpEmail } from "../utils/mailer.util.js";

import {
    findPendingByEmail,
    upsertPendingSignup,
    refreshPendingOtp,
    incrementOtpAttempts,
    deletePendingSignup,
} from "../repository/pendingSignup.repository.js";

import {
    createUser,
    findUserByEmail,
    findUserByCollegeAndRollNo,
} from "../repository/user.repository.js";

const OTP_LENGTH =
    Number(process.env.OTP_LENGTH) || 4;

const OTP_EXPIRY_MINUTES =
    Number(process.env.OTP_EXPIRY_MINUTES) || 5;

const OTP_RESEND_COOLDOWN_SECONDS =
    Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 30;

const OTP_MAX_ATTEMPTS =
    Number(process.env.OTP_MAX_ATTEMPTS) || 5;

const getOtpExpiry = () =>
    new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

/**
 * Throws a 429 if the last OTP for this pending signup was
 * sent less than OTP_RESEND_COOLDOWN_SECONDS ago.
 */
const assertResendCooldownElapsed = (pendingSignup) => {
    if (!pendingSignup?.lastOtpSentAt) {
        return;
    }

    const elapsedMs =
        Date.now() - pendingSignup.lastOtpSentAt.getTime();

    const remainingSeconds = Math.ceil(
        (OTP_RESEND_COOLDOWN_SECONDS * 1000 - elapsedMs) / 1000
    );

    if (remainingSeconds > 0) {
        throw new ApiError(
            429,
            `Please wait ${remainingSeconds}s before requesting another OTP`
        );
    }
};

/**
 * POST /api/auth/signup/initiate
 * Validates the signup form, stages the data (with an already
 * hashed password) in PendingSignup, and emails a fresh OTP.
 */
const initiateSignup = asyncHandler(async (req, res) => {
    const errors = validateSignupInput(req.body);

    if (errors.length > 0) {
        throw new ApiError(400, errors[0], errors);
    }

    const fullName = req.body.fullName.trim();
    const rollNo = req.body.rollNo.trim();
    const college = req.body.college.trim();
    const email = normalizeEmail(req.body.email);
    const phone = req.body.phone.trim();
    const password = req.body.password;

    const existingUser = await findUserByEmail(email);

    if (existingUser) {
        throw new ApiError(
            409,
            "An account with this email already exists"
        );
    }

    const existingRollNo = await findUserByCollegeAndRollNo(
        college,
        rollNo
    );

    if (existingRollNo) {
        throw new ApiError(
            409,
            "An account with this roll no. already exists for this college"
        );
    }

    const existingPending = await findPendingByEmail(email);

    if (existingPending) {
        assertResendCooldownElapsed(existingPending);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const otp = generateOtp(OTP_LENGTH);
    const otpHash = await hashOtp(otp);

    await upsertPendingSignup({
        fullName,
        rollNo,
        college,
        email,
        phone,
        passwordHash,
        otpHash,
        otpExpiresAt: getOtpExpiry(),
    });

    await sendOtpEmail(email, otp);

    return res.status(200).json(
        new ApiResponse(
            200,
            { email },
            "OTP sent to your email. It expires in " +
                OTP_EXPIRY_MINUTES +
                " minutes."
        )
    );
});

/**
 * POST /api/auth/signup/resend-otp
 * Regenerates the OTP for an existing pending signup.
 */
const resendSignupOtp = asyncHandler(async (req, res) => {
    const email = req.body.email
        ? normalizeEmail(req.body.email)
        : null;

    if (!email) {
        throw new ApiError(400, "Email is required");
    }

    const pendingSignup = await findPendingByEmail(email);

    if (!pendingSignup) {
        throw new ApiError(
            404,
            "No pending signup found for this email. Please sign up again."
        );
    }

    assertResendCooldownElapsed(pendingSignup);

    const otp = generateOtp(OTP_LENGTH);
    const otpHash = await hashOtp(otp);

    await refreshPendingOtp(pendingSignup._id, {
        otpHash,
        otpExpiresAt: getOtpExpiry(),
    });

    await sendOtpEmail(email, otp);

    return res.status(200).json(
        new ApiResponse(
            200,
            { email },
            "A new OTP has been sent to your email."
        )
    );
});

/**
 * POST /api/auth/signup/verify
 * Verifies the OTP and, on success, creates the permanent
 * User record from the staged pending signup data.
 */
const verifySignupOtp = asyncHandler(async (req, res) => {
    const email = req.body.email
        ? normalizeEmail(req.body.email)
        : null;

    const otp = req.body.otp?.trim();

    if (!email || !otp) {
        throw new ApiError(400, "Email and OTP are required");
    }

    const pendingSignup = await findPendingByEmail(email);

    if (!pendingSignup) {
        throw new ApiError(
            404,
            "No pending signup found for this email. Please sign up again."
        );
    }

    if (pendingSignup.otpExpiresAt.getTime() < Date.now()) {
        await deletePendingSignup(pendingSignup._id);

        throw new ApiError(
            400,
            "OTP has expired. Please sign up again."
        );
    }

    if (pendingSignup.otpAttempts >= OTP_MAX_ATTEMPTS) {
        await deletePendingSignup(pendingSignup._id);

        throw new ApiError(
            400,
            "Too many incorrect attempts. Please sign up again."
        );
    }

    const isOtpValid = await compareOtp(otp, pendingSignup.otpHash);

    if (!isOtpValid) {
        const updatedPending = await incrementOtpAttempts(
            pendingSignup._id
        );

        if (updatedPending.otpAttempts >= OTP_MAX_ATTEMPTS) {
            await deletePendingSignup(pendingSignup._id);

            throw new ApiError(
                400,
                "Too many incorrect attempts. Please sign up again."
            );
        }

        throw new ApiError(
            400,
            `Invalid OTP. ${
                OTP_MAX_ATTEMPTS - updatedPending.otpAttempts
            } attempt(s) remaining.`
        );
    }

    // Guard against a race where the account was created by
    // another request between initiate and verify.
    const existingUser = await findUserByEmail(email);

    if (existingUser) {
        await deletePendingSignup(pendingSignup._id);

        throw new ApiError(
            409,
            "An account with this email already exists"
        );
    }

    const user = await createUser({
        fullName: pendingSignup.fullName,
        rollNo: pendingSignup.rollNo,
        college: pendingSignup.college,
        email: pendingSignup.email,
        phone: pendingSignup.phone,
        passwordHash: pendingSignup.passwordHash,
    });

    await deletePendingSignup(pendingSignup._id);

    return res.status(201).json(
        new ApiResponse(
            201,
            {
                id: user._id,
                name: user.name,
                email: user.email,
                rollNo: user.rollNo,
                college: user.college,
            },
            "Signup successful"
        )
    );
});

export {
    initiateSignup,
    resendSignupOtp,
    verifySignupOtp,
};
