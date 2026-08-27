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

export {
    sendOtpEmail,
};
