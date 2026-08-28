import nodemailer from "nodemailer";

/*
 * Two delivery paths, chosen by environment:
 *
 *   1. Brevo HTTPS API - used whenever BREVO_API_KEY is set.
 *   2. Gmail SMTP      - fallback, for local development.
 *
 * The HTTPS path exists because most free PaaS tiers (Render
 * included) block outbound SMTP ports 25/465/587. On those hosts
 * nodemailer fails either with ETIMEDOUT (IPv4, port blocked) or
 * ENETUNREACH (IPv6, no route) and no transport option fixes it.
 * Port 443 is never blocked, so an HTTP API always gets through.
 *
 * Brevo was chosen over Resend because it allows a single verified
 * sender address on a domain you do not own (e.g. a Gmail address),
 * so it works without buying and verifying a domain first.
 */

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

const DEFAULT_SENDER_NAME = "Mridang 2k26";

let cachedTransporter = null;

/**
 * Resolves the configured sender into its name and address parts.
 * Accepts either "Name <addr@example.com>" or a bare address.
 */
const getSender = () => {
    const configured =
        process.env.MAIL_FROM || process.env.SMTP_USER;

    if (!configured) {
        throw new Error(
            "No sender address configured. Set MAIL_FROM (or SMTP_USER for local SMTP)."
        );
    }

    const match = configured.match(/^\s*(.*?)\s*<\s*(.+?)\s*>\s*$/);

    if (match) {
        return {
            name: match[1] || DEFAULT_SENDER_NAME,
            email: match[2],
        };
    }

    return {
        name: DEFAULT_SENDER_NAME,
        email: configured.trim(),
    };
};

const getFromAddress = () => {
    const { name, email } = getSender();

    return `"${name}" <${email}>`;
};

const sendViaBrevo = async ({ to, subject, text, html }) => {
    const response = await fetch(BREVO_ENDPOINT, {
        method: "POST",

        headers: {
            "api-key": process.env.BREVO_API_KEY,
            "content-type": "application/json",
            accept: "application/json",
        },

        body: JSON.stringify({
            sender: getSender(),
            to: [{ email: to }],
            subject,
            textContent: text,
            htmlContent: html,
        }),

        // Without this a hung request would keep the signup
        // response waiting, since the OTP send is awaited.
        signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
        let detail = "";

        try {
            const body = await response.json();
            detail = body?.message || JSON.stringify(body);
        } catch {
            detail = await response.text().catch(() => "");
        }

        throw new Error(
            `Brevo rejected the email (HTTP ${response.status}): ${detail}`
        );
    }

    return response.json().catch(() => null);
};

const getTransporter = () => {
    if (cachedTransporter) {
        return cachedTransporter;
    }

    const {
        SMTP_HOST,
        SMTP_PORT,
        SMTP_USER,
        SMTP_PASS,
    } = process.env;

    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
        throw new Error(
            "No email transport configured. Set BREVO_API_KEY, or SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS for local SMTP."
        );
    }

    cachedTransporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: Number(SMTP_PORT) === 465,
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS,
        },

        connectionTimeout: 60000,
        greetingTimeout: 30000,
        socketTimeout: 120000,
    });

    return cachedTransporter;
};

const sendViaSmtp = async ({ to, subject, text, html }) => {
    const transporter = getTransporter();

    await transporter.sendMail({
        from: getFromAddress(),
        to,
        subject,
        text,
        html,
    });
};

/**
 * Single entry point for outbound email. Picks the HTTPS API when
 * available and falls back to SMTP otherwise.
 */
const deliver = async (message) => {
    if (process.env.BREVO_API_KEY) {
        return sendViaBrevo(message);
    }

    return sendViaSmtp(message);
};

/**
 * Sends the signup OTP to the given email address.
 */
const sendOtpEmail = async (to, otp) => {
    const expiryMinutes =
        process.env.OTP_EXPIRY_MINUTES || 5;

    await deliver({
        to,
        subject: "Your Mridang 2k26 verification code",
        text: `Your verification code is ${otp}. It expires in ${expiryMinutes} minutes. Do not share this code with anyone.`,
        html: `
            <div style="font-family: sans-serif; font-size: 15px; color: #1a0a10;">
                <p>Your Mridang 2k26 verification code is:</p>
                <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px;">${otp}</p>
                <p>This code expires in ${expiryMinutes} minutes.</p>
                <p style="color: #6b5560; font-size: 13px;">
                    Tip: if our emails land in your spam folder, mark this one
                    as "Not spam" so you receive future Mridang updates.
                </p>
                <p>If you did not request this, you can safely ignore this email.</p>
            </div>
        `,
    });
};

/**
 * Sends the password-reset OTP to the given email address.
 */
const sendPasswordResetOtpEmail = async (to, otp) => {
    const expiryMinutes =
        process.env.OTP_EXPIRY_MINUTES || 5;

    await deliver({
        to,
        subject: "Reset your Mridang 2k26 password",
        text: `Your password reset code is ${otp}. It expires in ${expiryMinutes} minutes. If you did not request a password reset, ignore this email and your password will stay unchanged.`,
        html: `
            <div style="font-family: sans-serif; font-size: 15px; color: #1a0a10;">
                <p>We received a request to reset your Mridang 2k26 password.</p>
                <p>Your password reset code is:</p>
                <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px;">${otp}</p>
                <p>This code expires in ${expiryMinutes} minutes.</p>
                <p style="color: #6b5560; font-size: 13px;">
                    Tip: if our emails land in your spam folder, mark this one
                    as "Not spam" so you receive future Mridang updates.
                </p>
                <p>
                    If you did not request a password reset, you can safely ignore
                    this email - your password will stay unchanged.
                </p>
            </div>
        `,
    });
};

/**
 * Sends a confirmation email after a successful event
 * registration, including social links so attendees can
 * follow along for updates.
 */
const sendEventRegistrationConfirmationEmail = async (
    to,
    { fullName, eventTitle }
) => {
    const youtubeUrl = "https://www.youtube.com/@MridangIIITU";
    const instagramUrl = "https://www.instagram.com/mridang_iiitu/";

    await deliver({
        to,
        subject: `Registration confirmed - ${eventTitle} | Mridang 2k26`,
        text:
            `Hi ${fullName},\n\n` +
            `You have registered for ${eventTitle} successfully.\n\n` +
            `The team will review your application and will contact you shortly.\n\n` +
            `Follow us:\n` +
            `YouTube - ${youtubeUrl}\n` +
            `Instagram - ${instagramUrl}\n`,
        html: `
            <div style="font-family: sans-serif; font-size: 15px; color: #1a0a10; line-height: 1.6;">
                <p>Hi ${fullName},</p>
                <p>
                    You have registered for <strong>${eventTitle}</strong> successfully.
                </p>
                <p>
                    The team will review your application and will contact you shortly.
                </p>
                <p style="margin-top: 24px;">Follow us:</p>
                <div style="display: flex; align-items: center; gap: 16px;">
                    <a href="${youtubeUrl}" style="text-decoration: none; color: #1a0a10; display: inline-flex; align-items: center; gap: 6px;">
                        <img src="https://cdn.simpleicons.org/youtube/FF0000" alt="YouTube" width="20" height="20" style="vertical-align: middle;" />
                        YouTube
                    </a>
                    <a href="${instagramUrl}" style="text-decoration: none; color: #1a0a10; display: inline-flex; align-items: center; gap: 6px;">
                        <img src="https://cdn.simpleicons.org/instagram/E1306C" alt="Instagram" width="20" height="20" style="vertical-align: middle;" />
                        Instagram
                    </a>
                </div>
            </div>
        `,
    });
};

export {
    sendOtpEmail,
    sendPasswordResetOtpEmail,
    sendEventRegistrationConfirmationEmail,
};
