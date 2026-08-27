import nodemailer from "nodemailer";

let cachedTransporter = null;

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
            "SMTP configuration is missing. Set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS in the environment."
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

        // Reuse a single authenticated connection across sends.
        // Without pooling every email pays for a fresh TCP + TLS +
        // SMTP AUTH handshake, which is the bulk of the latency when
        // the app server and the mail server are far apart.
        pool: true,
        maxConnections: 3,

        // Hard ceilings so a silently stalled socket fails fast
        // instead of hanging the request for minutes. Nodemailer's
        // defaults are generous enough to look like a hung server.
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
    });

    return cachedTransporter;
};

/**
 * Sends the signup OTP to the given email address.
 */
const sendOtpEmail = async (to, otp) => {
    const transporter = getTransporter();

    const fromAddress =
        process.env.SMTP_USER;

    await transporter.sendMail({
        from: `"Mridang 2k26" <${fromAddress}>`,
        to,
        subject: "Your Mridang 2k26 verification code",
        text: `Your verification code is ${otp}. It expires in ${process.env.OTP_EXPIRY_MINUTES || 5} minutes. Do not share this code with anyone.`,
        html: `
            <div style="font-family: sans-serif; font-size: 15px; color: #1a0a10;">
                <p>Your Mridang 2k26 verification code is:</p>
                <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px;">${otp}</p>
                <p>This code expires in ${process.env.OTP_EXPIRY_MINUTES || 5} minutes.</p>
                <p>If you did not request this, you can safely ignore this email.</p>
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
    const transporter = getTransporter();

    const fromAddress =
        process.env.SMTP_USER;

    const youtubeUrl = "https://www.youtube.com/@MridangIIITU";
    const instagramUrl = "https://www.instagram.com/mridang_iiitu/";

    await transporter.sendMail({
        from: `"Mridang 2k26" <${fromAddress}>`,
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
    sendEventRegistrationConfirmationEmail,
};
