import jwt from "jsonwebtoken";

import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { normalizeEmail } from "../utils/normalizeEmail.util.js";
import {
    setAuthCookies,
    clearAuthCookies,
} from "../utils/authCookies.util.js";

import {
    findUserByEmailWithSecrets,
    findUserByIdWithSecrets,
    setRefreshToken,
} from "../repository/user.repository.js";

const toPublicUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    rollNo: user.rollNo,
    college: user.college,
    phone: user.phone,
    role: user.role,
});

/**
 * POST /api/auth/login
 * Verifies email + password and issues access/refresh tokens
 * as httpOnly cookies.
 */
const login = asyncHandler(async (req, res) => {
    const email = req.body.email
        ? normalizeEmail(req.body.email)
        : null;

    const password = req.body.password;

    if (!email || !password) {
        throw new ApiError(400, "Email and password are required");
    }

    const user = await findUserByEmailWithSecrets(email);

    if (!user) {
        throw new ApiError(401, "Invalid email or password");
    }

    const isPasswordCorrect = await user.isPasswordCorrect(password);

    if (!isPasswordCorrect) {
        throw new ApiError(401, "Invalid email or password");
    }

    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    await setRefreshToken(user._id, refreshToken);

    setAuthCookies(res, accessToken, refreshToken);

    return res.status(200).json(
        new ApiResponse(
            200,
            { user: toPublicUser(user), accessToken },
            "Login successful"
        )
    );
});

/**
 * POST /api/auth/refresh
 * Issues a new access token from a valid refresh token.
 */
const refreshSession = asyncHandler(async (req, res) => {
    const refreshToken =
        req.cookies?.refreshToken ||
        req.body?.refreshToken ||
        null;

    if (!refreshToken) {
        throw new ApiError(401, "Refresh token is required");
    }

    let decoded;

    try {
        decoded = jwt.verify(
            refreshToken,
            process.env.REFRESH_TOKEN_SECRET
        );
    } catch (error) {
        throw new ApiError(401, "Invalid or expired refresh token");
    }

    if (!decoded?.id) {
        throw new ApiError(401, "Invalid refresh token");
    }

    const user = await findUserByIdWithSecrets(decoded.id);

    if (!user || user.refreshToken !== refreshToken) {
        throw new ApiError(401, "Refresh token is no longer valid");
    }

    const newAccessToken = user.generateAccessToken();
    const newRefreshToken = user.generateRefreshToken();

    await setRefreshToken(user._id, newRefreshToken);

    setAuthCookies(res, newAccessToken, newRefreshToken);

    return res.status(200).json(
        new ApiResponse(
            200,
            { accessToken: newAccessToken },
            "Session refreshed"
        )
    );
});

/**
 * POST /api/auth/logout
 * Clears the refresh token and auth cookies.
 */
const logout = asyncHandler(async (req, res) => {
    if (req.user?._id) {
        await setRefreshToken(req.user._id, null);
    }

    clearAuthCookies(res);

    return res.status(200).json(
        new ApiResponse(200, null, "Logged out")
    );
});

/**
 * GET /api/auth/me
 * Returns the currently authenticated user (via `protect`).
 */
const getMe = asyncHandler(async (req, res) => {
    return res.status(200).json(
        new ApiResponse(
            200,
            { user: toPublicUser(req.user) },
            "Current user"
        )
    );
});

export {
    login,
    refreshSession,
    logout,
    getMe,
};
