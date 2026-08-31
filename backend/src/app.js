import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/auth.routes.js";
import registrationRoutes from "./routes/registration.routes.js";
import merchRoutes from "./routes/merch.routes.js";
import passRoutes from "./routes/pass.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import campusAmbassadorRoutes from "./routes/campusAmbassador.routes.js";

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

app.use(
    "/api/campus-ambassador",
    campusAmbassadorRoutes
);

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

        return res
            .status(
                err.statusCode ||
                    500
            )
            .json({
                success:
                    false,

                code:
                    "INTERNAL_SERVER_ERROR",

                message:
                    err.message ||
                    "Internal server error",
            });
    }
);

export default app;