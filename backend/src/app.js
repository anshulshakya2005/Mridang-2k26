import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/auth.routes.js";
import registrationRoutes from "./routes/registration.routes.js";
import merchRoutes from "./routes/merch.routes.js";
import passRoutes from "./routes/pass.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import campusAmbassadorRoutes from "./routes/campusAmbassador.routes.js";
import { ApiError } from "./utils/apiError.util.js";

const app =
    express();

// CLIENT_URL supports one or more comma-separated origins,
// e.g. "http://localhost:5173,https://mridang.example.com"
// so the same backend can serve local dev, staging and
// production frontends without a code change.
const allowedOrigins = (
    process.env.CLIENT_URL ||
    "http://localhost:5173"
)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(
    cors({
        origin: (origin, callback) => {
            // No origin header (e.g. curl, server-to-server,
            // same-origin requests) - allow it through.
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            return callback(
                new Error(
                    `Origin ${origin} is not allowed by CORS`
                )
            );
        },
        credentials:
            true,
    })
);

app.use(
    express.json({
        limit: "1mb",
    })
);

app.use(
    cookieParser()
);

app.get(
    "/health",
    (req, res) => {
        res.status(200).json({
            success: true,
            message:
                "Backend is running",
        });
    }
);

app.use(
    "/api/auth",
    authRoutes
);

app.use(
    "/api/registrations",
    registrationRoutes
);

app.use(
    "/api/merch",
    merchRoutes
);

app.use(
    "/api/passes",
    passRoutes
);

app.use(
    "/api/admin",
    adminRoutes
);

/* Portal responses carry per-account data, so they must never be reused from a
   cache. Without this, a back-navigation or a shared proxy could serve one
   ambassador the dashboard payload of whoever loaded it previously. */
app.use(
    "/api/campus-ambassador",
    (req, res, next) => {
        res.set(
            "Cache-Control",
            "no-store, no-cache, must-revalidate, private"
        );
        res.set(
            "Pragma",
            "no-cache"
        );
        res.set(
            "Vary",
            "Authorization"
        );
        next();
    },
    campusAmbassadorRoutes
);

/*
 * Global error handler.
 *
 * The message sent to the client is chosen deliberately rather than
 * being taken from err.message unconditionally, which is what this
 * used to do.
 *
 * That leaked infrastructure detail. A failed Atlas DNS lookup surfaced
 * in the UI as
 * "getaddrinfo ENOTFOUND cluster0-shard-00-02.ukxoc.mongodb.net",
 * handing out the cluster hostname and shard naming; driver timeouts,
 * duplicate-key errors and JSON parse failures were similarly verbose.
 * None of it is actionable for a user and all of it is useful to an
 * attacker mapping the stack.
 *
 * So only ApiError messages are passed through. Those are written BY US
 * for the caller ("Invalid username or password", "Deadline must be a
 * valid future date"), so they are safe by construction. Anything else
 * is an unexpected failure and collapses to a generic sentence.
 *
 * The full error is still logged server-side, so debugging loses
 * nothing - the detail moves to the logs instead of the response.
 */
const isClientError = (statusCode) =>
    statusCode >= 400 && statusCode < 500;

app.use(
    (err, req, res, next) => {
        console.error(
            "Unhandled error:",
            err
        );

        if (
            res.headersSent
        ) {
            return next(err);
        }

        const statusCode =
            Number.isInteger(
                err?.statusCode
            ) &&
            err.statusCode >= 400 &&
            err.statusCode <= 599
                ? err.statusCode
                : 500;

        /* An ApiError is a deliberate, caller-facing message. Anything
           else - a Mongo driver error, a TypeError, a CORS rejection -
           is internal and must not be echoed back. */
        const isIntentional =
            err instanceof ApiError;

        // express.json() rejects malformed bodies before any route runs.
        // Worth its own message: without it the client gets an opaque
        // 500 for what is really a bad request.
        const isBadJson =
            err?.type ===
                "entity.parse.failed" ||
            (err instanceof
                SyntaxError &&
                "body" in err);

        if (isBadJson) {
            return res.status(400).json({
                success: false,
                code: "BAD_REQUEST",
                message:
                    "The request could not be read. Please try again.",
            });
        }

        const message = isIntentional
            ? err.message
            : isClientError(statusCode)
              ? "The request could not be completed. Please check your input and try again."
              : "Something went wrong on our end. Please try again in a moment.";

        return res.status(statusCode).json({
            success: false,

            code: isClientError(statusCode)
                ? "BAD_REQUEST"
                : "INTERNAL_SERVER_ERROR",

            message,
        });
    }
);

export default app;