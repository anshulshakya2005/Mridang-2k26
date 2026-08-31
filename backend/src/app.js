import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/auth.routes.js";
import registrationRoutes from "./routes/registration.routes.js";
import merchRoutes from "./routes/merch.routes.js";
import passRoutes from "./routes/pass.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import campusAmbassadorRoutes from "./routes/campusAmbassador.routes.js";
import { ApiError } from "./utils/apiError.util.js";

const app =
    express();

/*
 * Render (and every comparable PaaS) terminates TLS at a proxy, so
 * req.ip is the proxy's address unless Express is told how many hops to
 * trust. Without this the rate limiters below see one client for the
 * whole internet and throttle everybody at once.
 *
 * The number of proxies, deliberately NOT `true`. Trusting every hop
 * means trusting a client-supplied X-Forwarded-For, which lets an
 * attacker present a fresh IP on every request and skip the limiter
 * entirely - it would look configured while enforcing nothing.
 */
app.set(
    "trust proxy",
    Number(process.env.TRUST_PROXY_HOPS) || 1
);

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

            /* An ApiError, not a plain Error: the global handler only
               passes through messages it knows are caller-facing, so a
               plain Error here surfaced as a 500. A rejected origin is
               the caller's problem and a 403 says so. The offending
               origin is deliberately not echoed back. */
            return callback(
                new ApiError(
                    403,
                    "Origin is not allowed"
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

/*
 * Rate limiting.
 *
 * This is a severity reducer, not a fix for any single bug: it does not
 * make an OTP unguessable or a validator type-safe. What it does is turn
 * "exploitable in one burst" into "sustained, slow and noisy in the
 * logs", which is the difference between an incident and a log entry.
 *
 * It matters most for the endpoints that (a) guess credentials, (b) send
 * mail on our quota, or (c) run bcrypt at cost 12 - roughly 250ms of
 * pinned CPU - on an UNAUTHENTICATED request. That last one is an
 * application-layer DoS on a single-core instance: the defence is slow
 * by design, which makes it a weapon when anyone can trigger it for
 * free.
 */
const rateLimitResponse = (message) => ({
    success: false,
    code: "RATE_LIMITED",
    message,
});

/*
 * Ceilings are per IP, and the audience for this site is a college fest:
 * most of it arrives from campus wifi behind a single NAT, so one "IP"
 * is potentially the entire student body. A limit tuned as though an IP
 * were a person would take the whole campus offline the first time the
 * hall filled up, which is a worse outcome than the abuse being guarded
 * against.
 *
 * They are therefore sized to stop automated abuse - thousands of
 * requests a minute, mass mail-quota burning - rather than to police
 * individual behaviour. The per-account controls do that job and are
 * unaffected by NAT: OTPs allow 5 attempts per record (atomically, see
 * passwordReset.controller.js), and resends are on a per-email cooldown.
 *
 * Every ceiling is env-tunable so it can be raised mid-event without a
 * redeploy.
 */
const limitFromEnv = (name, fallback) =>
    Number(process.env[name]) || fallback;

/*
 * SEPARATE rateLimit() instances, not one instance mounted three times.
 * Each call builds its own store, so mounting a single shared instance
 * on /api/auth, /api/admin/login and the portal login would put all
 * three on ONE counter - failed student logins would consume the
 * organisers' admin budget and vice versa.
 */
const buildLimiter = ({ max, message }) =>
    rateLimit({
        windowMs: 15 * 60 * 1000,
        max,
        skipSuccessfulRequests: true,
        standardHeaders: true,
        legacyHeaders: false,
        message: rateLimitResponse(message),
    });

const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: limitFromEnv("RATE_LIMIT_GLOBAL_MAX", 3000),
    standardHeaders: true,
    legacyHeaders: false,
    message: rateLimitResponse(
        "Too many requests. Please slow down and try again shortly."
    ),
});

/*
 * skipSuccessfulRequests on the three below: a legitimate user who signs
 * in repeatedly is never throttled, while one generating failures is.
 *
 * It is a weaker filter than it reads, though - a 400 from a validation
 * error also counts as a failure, so a buggy client retrying a bad body
 * spends the budget for everyone sharing its egress. That is the other
 * reason these ceilings are not tight.
 */
const authLimiter = buildLimiter({
    max: limitFromEnv("RATE_LIMIT_AUTH_MAX", 150),
    message: "Too many attempts. Please try again in a few minutes.",
});

/* Tighter: the organiser audience is a handful of people, so a low
   ceiling here costs nobody anything and this is the most valuable
   credential on the system. */
const adminLoginLimiter = buildLimiter({
    max: limitFromEnv("RATE_LIMIT_ADMIN_LOGIN_MAX", 30),
    message: "Too many attempts. Please try again in a few minutes.",
});

/* In between: more accounts than admin, far fewer than the public site,
   and they may share campus egress too. */
const portalLoginLimiter = buildLimiter({
    max: limitFromEnv("RATE_LIMIT_PORTAL_LOGIN_MAX", 80),
    message: "Too many attempts. Please try again in a few minutes.",
});

app.use(globalLimiter);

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
    authLimiter,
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

/* The limiter is scoped to the login route rather than the whole admin
   router: organisers legitimately page through lists and pull exports in
   bursts, and throttling that would break the dashboard. Only the
   unauthenticated credential check needs the guard. */
app.use(
    "/api/admin/login",
    adminLoginLimiter
);

app.use(
    "/api/admin",
    adminRoutes
);

/* Portal responses carry per-account data, so they must never be reused from a
   cache. Without this, a back-navigation or a shared proxy could serve one
   ambassador the dashboard payload of whoever loaded it previously. */
/* Same reasoning as the admin router: gate the credential check, not
   every portal request. */
app.use(
    "/api/campus-ambassador/portal/login",
    portalLoginLimiter
);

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