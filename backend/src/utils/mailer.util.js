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
 * Sends a confirmation email after a merchandise pre-order.
 *
 * Deliberately states that payment is still being verified: the buyer
 * has uploaded a proof but an organiser has not checked it yet, so
 * promising a confirmed order here would be wrong.
 */
const sendMerchOrderConfirmationEmail = async (
    to,
    {
        fullName,
        orderCode,
        itemLabel,
        size,
        quantity,
        totalAmount,
        imageUrl,
        merchUrl,
    }
) => {
    const amount = `Rs. ${totalAmount}`;

    /*
     * Everything below is built with nested <table> elements and inline
     * styles on purpose. Email clients are not browsers: Outlook renders
     * through Word's HTML engine, so flexbox, grid and external
     * stylesheets are unreliable, and tables are the only layout
     * primitive that behaves everywhere.
     *
     * Where a modern-only property is used (border-radius, gradients) it
     * is paired with a solid background-color first, so Outlook simply
     * shows square corners and a flat colour instead of breaking.
     */

    /*
     * The product photo is a remote <img>, not an inline CID attachment.
     * A CID would render without the recipient clicking "show images",
     * but it means shipping the bytes through the mail provider on every
     * send, and the source images are 227KB-984KB. The URL points at a
     * Cloudinary transformation (w_320,f_auto,q_auto) that delivers
     * roughly 19-62KB instead.
     *
     * Consequence worth knowing: most clients block remote images until
     * the reader allows them, so nothing essential lives in the picture.
     * Every detail is repeated as text beside it, and in the plain text
     * part.
     */
    const productCell = imageUrl
        ? `
                                <td width="132" valign="top" style="padding: 0 16px 0 0;">
                                    <img src="${imageUrl}" alt="${itemLabel}" width="120" style="display: block; width: 120px; max-width: 120px; height: auto; border: 1px solid #3a1a20; border-radius: 8px;" />
                                </td>`
        : "";

    // Bulletproof button: a padded <a> inside a background-coloured
    // table cell, which is the only pattern that survives Outlook.
    const merchButtonHtml = merchUrl
        ? `
                        <tr>
                            <td align="center" style="padding: 26px 28px 6px;">
                                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                    <tr>
                                        <td align="center" bgcolor="#FFE5E5" style="border-radius: 8px;">
                                            <a href="${merchUrl}" style="display: inline-block; padding: 13px 30px; font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; letter-spacing: 1.5px; color: #280001; text-decoration: none; border-radius: 8px;">EXPLORE MORE MERCH</a>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>`
        : "";

    const merchLinkText = merchUrl
        ? `Thank you! Check out more merchandise at ${merchUrl}\n`
        : "Thank you!\n";

    await deliver({
        to,
        subject: `Order placed successfully - ${orderCode} | Mridang 2k26`,
        text:
            `Hi ${fullName},\n\n` +
            `ORDER PLACED SUCCESSFULLY\n\n` +
            `Order code: ${orderCode}\n` +
            `Item: ${itemLabel}\n` +
            `Size: ${size}\n` +
            `Quantity: ${quantity}\n` +
            `Total amount: ${amount}\n\n` +
            `Our team will verify your payment and you will be notified once ` +
            `it gets verified.\n\n` +
            `This is a pre-order for collection at the fest - it will not be ` +
            `shipped. Please keep your order code handy when collecting your ` +
            `merchandise.\n\n` +
            merchLinkText,
        html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Order Placed Successfully</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4eef0;">

    <!-- Preheader: the grey preview line next to the subject in most
         inboxes. Hidden in the body itself, otherwise the client would
         pull the first visible words instead, which reads badly. -->
    <div style="display: none; max-height: 0; overflow: hidden; mso-hide: all;">
        ${itemLabel} &middot; size ${size} &middot; ${amount} &middot; order ${orderCode}
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4eef0;">
        <tr>
            <td align="center" style="padding: 24px 12px;">

                <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 600px; max-width: 600px; background-color: #1a0a10; border-radius: 14px; overflow: hidden;">

                    <!-- Brand band. Solid colour first so Outlook, which
                         ignores gradients, still gets the maroon. -->
                    <tr>
                        <td align="center" bgcolor="#5E0000" style="background-color: #5E0000; background-image: linear-gradient(105deg, #5E0000 0%, #36070A 100%); padding: 26px 28px 22px;">
                            <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 25px; font-weight: bold; letter-spacing: 5px; color: #ffffff;">
                                MRIDANG 2K26
                            </div>
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 11px; letter-spacing: 3px; color: #FF9797; padding-top: 7px;">
                                OFFICIAL MERCHANDISE
                            </div>
                        </td>
                    </tr>

                    <!-- Confirmation -->
                    <tr>
                        <td style="padding: 30px 28px 0;">
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 21px; font-weight: bold; color: #ffffff;">
                                Order Placed Successfully
                            </div>
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.6; color: #c9b3b8; padding-top: 10px;">
                                Hi ${fullName}, we&rsquo;ve received your merchandise pre-order.
                            </div>
                        </td>
                    </tr>

                    <!-- Order code -->
                    <tr>
                        <td style="padding: 20px 28px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#2a1016" style="background-color: #2a1016; border-radius: 10px;">
                                <tr>
                                    <td align="center" style="padding: 14px 16px;">
                                        <div style="font-family: Arial, Helvetica, sans-serif; font-size: 10px; letter-spacing: 2px; color: #9a8288;">
                                            ORDER CODE
                                        </div>
                                        <div style="font-family: 'Courier New', Courier, monospace; font-size: 21px; font-weight: bold; letter-spacing: 3px; color: #ffffff; padding-top: 6px;">
                                            ${orderCode}
                                        </div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Product: photo beside the details -->
                    <tr>
                        <td style="padding: 22px 28px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    ${productCell}
                                    <td valign="top">
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                                            <tr>
                                                <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 0 0 7px;">Item</td>
                                                <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 0 0 7px;">${itemLabel}</td>
                                            </tr>
                                            <tr>
                                                <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 7px 0; border-top: 1px solid #3a1a20;">Size</td>
                                                <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 7px 0; border-top: 1px solid #3a1a20;">${size}</td>
                                            </tr>
                                            <tr>
                                                <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 7px 0; border-top: 1px solid #3a1a20;">Quantity</td>
                                                <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 7px 0; border-top: 1px solid #3a1a20;">${quantity}</td>
                                            </tr>
                                            <tr>
                                                <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #FF9797; padding: 9px 0 0; border-top: 2px solid #5E0000;">Total paid</td>
                                                <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 19px; font-weight: bold; color: #ffffff; padding: 9px 0 0; border-top: 2px solid #5E0000;">${amount}</td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Verification status -->
                    <tr>
                        <td style="padding: 24px 28px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#2a1016" style="background-color: #2a1016; border-left: 3px solid #FF9797; border-radius: 6px;">
                                <tr>
                                    <td style="padding: 14px 16px; font-family: Arial, Helvetica, sans-serif; font-size: 13px; line-height: 1.6; color: #e2d2d6;">
                                        <strong style="color: #ffffff;">Payment under verification.</strong><br />
                                        Our team will verify your payment and you will be
                                        notified once it gets verified.
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Pickup -->
                    <tr>
                        <td style="padding: 18px 28px 0; font-family: Arial, Helvetica, sans-serif; font-size: 13px; line-height: 1.7; color: #c9b3b8;">
                            This is a <strong style="color: #ffffff;">pre-order for collection at the fest</strong>
                            &mdash; it will not be shipped. Please keep your order code
                            handy when collecting your merchandise.
                        </td>
                    </tr>
                    ${merchButtonHtml}

                    <!-- Sign-off -->
                    <tr>
                        <td align="center" style="padding: 22px 28px 28px; font-family: Georgia, 'Times New Roman', serif; font-size: 15px; color: #ffffff;">
                            Thank you!
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td bgcolor="#140508" style="background-color: #140508; padding: 18px 28px;">
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.6; color: #7d666c;">
                                Indian Institute of Information Technology Una, Himachal Pradesh
                            </div>
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.6; color: #7d666c; padding-top: 6px;">
                                If our emails land in your spam folder, mark this one as
                                &ldquo;Not spam&rdquo; so you receive future Mridang updates.
                            </div>
                        </td>
                    </tr>

                </table>

            </td>
        </tr>
    </table>

</body>
</html>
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

/**
 * Sent when an organiser marks a merch payment verified.
 *
 * This exists because the order confirmation email tells the buyer
 * "you will be notified once it gets verified" - without this, that
 * promise was never kept.
 */
const sendMerchOrderVerifiedEmail = async (
    to,
    { fullName, orderCode, itemLabel, size, quantity, totalAmount }
) => {
    const amount = `Rs. ${totalAmount}`;

    await deliver({
        to,
        subject: `Payment verified - ${orderCode} | Mridang 2k26`,
        text:
            `Hi ${fullName},\n\n` +
            `PAYMENT VERIFIED\n\n` +
            `Your merchandise order is now confirmed.\n\n` +
            `Order code: ${orderCode}\n` +
            `Item: ${itemLabel}\n` +
            `Size: ${size}\n` +
            `Quantity: ${quantity}\n` +
            `Amount paid: ${amount}\n\n` +
            `Collect your merchandise at the fest - please bring your ` +
            `order code with you.\n\n` +
            `See you at Mridang 2k26!\n`,
        html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body style="margin: 0; padding: 0; background-color: #f4eef0;">
    <div style="display: none; max-height: 0; overflow: hidden; mso-hide: all;">
        ${itemLabel} &middot; ${size} &middot; order ${orderCode} is confirmed
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4eef0;">
        <tr>
            <td align="center" style="padding: 24px 12px;">
                <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 600px; max-width: 600px; background-color: #1a0a10; border-radius: 14px; overflow: hidden;">

                    <tr>
                        <td align="center" bgcolor="#125136" style="background-color: #125136; padding: 26px 28px 22px;">
                            <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 25px; font-weight: bold; letter-spacing: 5px; color: #ffffff;">
                                MRIDANG 2K26
                            </div>
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 11px; letter-spacing: 3px; color: #a7e8c8; padding-top: 7px;">
                                PAYMENT VERIFIED
                            </div>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 30px 28px 0;">
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 21px; font-weight: bold; color: #ffffff;">
                                Your order is confirmed
                            </div>
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.6; color: #c9b3b8; padding-top: 10px;">
                                Hi ${fullName}, we&rsquo;ve verified your payment.
                            </div>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 20px 28px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#2a1016" style="background-color: #2a1016; border-radius: 10px;">
                                <tr>
                                    <td align="center" style="padding: 14px 16px;">
                                        <div style="font-family: Arial, Helvetica, sans-serif; font-size: 10px; letter-spacing: 2px; color: #9a8288;">ORDER CODE</div>
                                        <div style="font-family: 'Courier New', Courier, monospace; font-size: 21px; font-weight: bold; letter-spacing: 3px; color: #ffffff; padding-top: 6px;">${orderCode}</div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 22px 28px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 0 0 7px;">Item</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 0 0 7px;">${itemLabel}</td>
                                </tr>
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 7px 0; border-top: 1px solid #3a1a20;">Size</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 7px 0; border-top: 1px solid #3a1a20;">${size}</td>
                                </tr>
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 7px 0; border-top: 1px solid #3a1a20;">Quantity</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 7px 0; border-top: 1px solid #3a1a20;">${quantity}</td>
                                </tr>
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #a7e8c8; padding: 9px 0 0; border-top: 2px solid #125136;">Amount paid</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 19px; font-weight: bold; color: #ffffff; padding: 9px 0 0; border-top: 2px solid #125136;">${amount}</td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 22px 28px 0; font-family: Arial, Helvetica, sans-serif; font-size: 13px; line-height: 1.7; color: #c9b3b8;">
                            Collect your merchandise at the fest &mdash; please
                            <strong style="color: #ffffff;">bring your order code</strong> with you.
                        </td>
                    </tr>

                    <tr>
                        <td align="center" style="padding: 24px 28px 28px; font-family: Georgia, 'Times New Roman', serif; font-size: 15px; color: #ffffff;">
                            See you at Mridang 2k26!
                        </td>
                    </tr>

                    <tr>
                        <td bgcolor="#140508" style="background-color: #140508; padding: 18px 28px;">
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.6; color: #7d666c;">
                                Indian Institute of Information Technology Una, Himachal Pradesh
                            </div>
                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>
</body>
</html>
        `,
    });
};

/*
 * ============================================================
 * FEST PASSES
 * ============================================================
 */

/** MALE -> Male, so the email does not shout at the reader. */
const humaniseGender = (gender) =>
    typeof gender === "string" && gender.length > 0
        ? gender.charAt(0) + gender.slice(1).toLowerCase()
        : "";

/**
 * The member list, as table rows.
 *
 * This is the part gate staff read off the phone before handing over
 * wristbands, so it is numbered - "member 4 of 6" is easier to call out
 * than hunting for a name in a block of text.
 */
const buildMemberRowsHtml = (members = []) =>
    members
        .map((member, index) => {
            // First row carries no top border, so it sits flush under
            // the heading instead of doubling up on the divider.
            const border =
                index === 0
                    ? ""
                    : "border-top: 1px solid #3a1a20;";

            return `
                                <tr>
                                    <td width="26" valign="top" style="font-family: 'Courier New', Courier, monospace; font-size: 12px; color: #9a8288; padding: 7px 0; ${border}">${
                                        index + 1
                                    }.</td>
                                    <td valign="top" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 7px 0; ${border}">${
                                        member.name
                                    }</td>
                                    <td align="right" valign="top" style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #c9b3b8; padding: 7px 0; ${border}">${humaniseGender(
                                        member.gender
                                    )}</td>
                                </tr>`;
        })
        .join("");

const buildMemberLinesText = (members = []) =>
    members
        .map(
            (member, index) =>
                `  ${index + 1}. ${member.name} (${humaniseGender(
                    member.gender
                )})`
        )
        .join("\n");

/**
 * Sent as soon as a pass is bought.
 *
 * Deliberately states that payment is still being verified: the buyer
 * has uploaded a proof but an organiser has not checked it yet, so
 * promising a confirmed pass here would be wrong.
 */
const sendPassOrderConfirmationEmail = async (
    to,
    {
        fullName,
        passCode,
        passLabel,
        memberCount,
        members,
        pricePerPerson,
        totalAmount,
        includesStay,
        nights,
        passesUrl,
    }
) => {
    const amount = `Rs. ${totalAmount}`;
    const rate = `Rs. ${pricePerPerson} x ${memberCount}`;

    /*
     * Accommodation is a common hall with mattresses, not allocated
     * rooms, so the copy says exactly that. Promising a room would
     * create a complaint at check-in.
     */
    const stayLine = includesStay
        ? `Includes stay for ${nights} ${
              nights === 1 ? "night" : "nights"
          } - a mattress in the common hall.`
        : "This pass does not include stay.";

    const passesButtonHtml = passesUrl
        ? `
                        <tr>
                            <td align="center" style="padding: 26px 28px 6px;">
                                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                    <tr>
                                        <td align="center" bgcolor="#FFE5E5" style="border-radius: 8px;">
                                            <a href="${passesUrl}" style="display: inline-block; padding: 13px 30px; font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; letter-spacing: 1.5px; color: #280001; text-decoration: none; border-radius: 8px;">VIEW ALL PASSES</a>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>`
        : "";

    await deliver({
        to,
        subject: `Pass booked - ${passCode} | Mridang 2k26`,
        text:
            `Hi ${fullName},\n\n` +
            `PASS BOOKED SUCCESSFULLY\n\n` +
            `Pass code: ${passCode}\n` +
            `Pass: ${passLabel}\n` +
            `Members: ${memberCount}\n` +
            `Price: ${rate}\n` +
            `Total amount: ${amount}\n\n` +
            `Members covered by this pass:\n` +
            `${buildMemberLinesText(members)}\n\n` +
            `${stayLine}\n\n` +
            `Our team will verify your payment and you will be notified once ` +
            `it gets verified.\n\n` +
            `At the gate, show this pass code. The names above will be ` +
            `checked before wristbands are handed out, so everyone listed ` +
            `should arrive together.\n\n` +
            (passesUrl
                ? `Thank you! See all passes at ${passesUrl}\n`
                : "Thank you!\n"),
        html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Pass Booked Successfully</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4eef0;">

    <!-- Preheader: the grey preview line next to the subject in most
         inboxes. Hidden in the body itself, otherwise the client would
         pull the first visible words instead. -->
    <div style="display: none; max-height: 0; overflow: hidden; mso-hide: all;">
        ${passLabel} &middot; ${memberCount} ${
            memberCount === 1 ? "member" : "members"
        } &middot; ${amount} &middot; pass ${passCode}
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4eef0;">
        <tr>
            <td align="center" style="padding: 24px 12px;">

                <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 600px; max-width: 600px; background-color: #1a0a10; border-radius: 14px; overflow: hidden;">

                    <!-- Brand band. Solid colour first so Outlook, which
                         ignores gradients, still gets the maroon. -->
                    <tr>
                        <td align="center" bgcolor="#5E0000" style="background-color: #5E0000; background-image: linear-gradient(105deg, #5E0000 0%, #36070A 100%); padding: 26px 28px 22px;">
                            <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 25px; font-weight: bold; letter-spacing: 5px; color: #ffffff;">
                                MRIDANG 2K26
                            </div>
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 11px; letter-spacing: 3px; color: #FF9797; padding-top: 7px;">
                                FEST PASS
                            </div>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 30px 28px 0;">
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 21px; font-weight: bold; color: #ffffff;">
                                Pass Booked Successfully
                            </div>
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.6; color: #c9b3b8; padding-top: 10px;">
                                Hi ${fullName}, we&rsquo;ve received your pass booking.
                            </div>
                        </td>
                    </tr>

                    <!-- Pass code: the thing shown at the gate, so it is
                         the largest element in the mail. -->
                    <tr>
                        <td style="padding: 20px 28px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#2a1016" style="background-color: #2a1016; border-radius: 10px;">
                                <tr>
                                    <td align="center" style="padding: 14px 16px;">
                                        <div style="font-family: Arial, Helvetica, sans-serif; font-size: 10px; letter-spacing: 2px; color: #9a8288;">
                                            PASS CODE
                                        </div>
                                        <div style="font-family: 'Courier New', Courier, monospace; font-size: 21px; font-weight: bold; letter-spacing: 3px; color: #ffffff; padding-top: 6px;">
                                            ${passCode}
                                        </div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Pass summary -->
                    <tr>
                        <td style="padding: 22px 28px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 0 0 7px;">Pass</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 0 0 7px;">${passLabel}</td>
                                </tr>
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 7px 0; border-top: 1px solid #3a1a20;">Members</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 7px 0; border-top: 1px solid #3a1a20;">${memberCount}</td>
                                </tr>
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 7px 0; border-top: 1px solid #3a1a20;">Price</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 7px 0; border-top: 1px solid #3a1a20;">${rate}</td>
                                </tr>
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #FF9797; padding: 9px 0 0; border-top: 2px solid #5E0000;">Total paid</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 19px; font-weight: bold; color: #ffffff; padding: 9px 0 0; border-top: 2px solid #5E0000;">${amount}</td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Members covered -->
                    <tr>
                        <td style="padding: 24px 28px 0;">
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 10px; letter-spacing: 2px; color: #9a8288; padding-bottom: 4px;">
                                MEMBERS COVERED
                            </div>
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${buildMemberRowsHtml(
                                members
                            )}
                            </table>
                        </td>
                    </tr>

                    <!-- Stay -->
                    <tr>
                        <td style="padding: 20px 28px 0; font-family: Arial, Helvetica, sans-serif; font-size: 13px; line-height: 1.7; color: #c9b3b8;">
                            ${stayLine}
                        </td>
                    </tr>

                    <!-- Verification status -->
                    <tr>
                        <td style="padding: 20px 28px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#2a1016" style="background-color: #2a1016; border-left: 3px solid #FF9797; border-radius: 6px;">
                                <tr>
                                    <td style="padding: 14px 16px; font-family: Arial, Helvetica, sans-serif; font-size: 13px; line-height: 1.6; color: #e2d2d6;">
                                        <strong style="color: #ffffff;">Payment under verification.</strong><br />
                                        Our team will verify your payment and you will be
                                        notified once it gets verified.
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Entry -->
                    <tr>
                        <td style="padding: 18px 28px 0; font-family: Arial, Helvetica, sans-serif; font-size: 13px; line-height: 1.7; color: #c9b3b8;">
                            At the gate, show this <strong style="color: #ffffff;">pass code</strong>.
                            The names above will be checked before wristbands are
                            handed out, so everyone listed should arrive together.
                        </td>
                    </tr>
                    ${passesButtonHtml}

                    <tr>
                        <td align="center" style="padding: 22px 28px 28px; font-family: Georgia, 'Times New Roman', serif; font-size: 15px; color: #ffffff;">
                            Thank you!
                        </td>
                    </tr>

                    <tr>
                        <td bgcolor="#140508" style="background-color: #140508; padding: 18px 28px;">
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.6; color: #7d666c;">
                                Indian Institute of Information Technology Una, Himachal Pradesh
                            </div>
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.6; color: #7d666c; padding-top: 6px;">
                                If our emails land in your spam folder, mark this one as
                                &ldquo;Not spam&rdquo; so you receive future Mridang updates.
                            </div>
                        </td>
                    </tr>

                </table>

            </td>
        </tr>
    </table>

</body>
</html>
        `,
    });
};

/**
 * Sent when an organiser marks a pass payment verified.
 *
 * This exists because the booking email tells the buyer "you will be
 * notified once it gets verified" - without this, that promise was never
 * kept. Green band rather than maroon so the two are distinguishable at
 * a glance in a crowded inbox.
 */
const sendPassVerifiedEmail = async (
    to,
    {
        fullName,
        passCode,
        passLabel,
        memberCount,
        members,
        totalAmount,
        includesStay,
        nights,
    }
) => {
    const amount = `Rs. ${totalAmount}`;

    const stayLine = includesStay
        ? `Your stay for ${nights} ${
              nights === 1 ? "night" : "nights"
          } is included - a mattress in the common hall.`
        : "This pass does not include stay.";

    await deliver({
        to,
        subject: `Pass confirmed - ${passCode} | Mridang 2k26`,
        text:
            `Hi ${fullName},\n\n` +
            `PAYMENT VERIFIED\n\n` +
            `Your pass is now confirmed.\n\n` +
            `Pass code: ${passCode}\n` +
            `Pass: ${passLabel}\n` +
            `Members: ${memberCount}\n` +
            `Amount paid: ${amount}\n\n` +
            `Members covered by this pass:\n` +
            `${buildMemberLinesText(members)}\n\n` +
            `${stayLine}\n\n` +
            `Show this pass code at the gate. The names above will be ` +
            `checked before wristbands are handed out, so everyone listed ` +
            `should arrive together.\n\n` +
            `See you at Mridang 2k26!\n`,
        html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body style="margin: 0; padding: 0; background-color: #f4eef0;">
    <div style="display: none; max-height: 0; overflow: hidden; mso-hide: all;">
        ${passLabel} &middot; ${memberCount} ${
            memberCount === 1 ? "member" : "members"
        } &middot; pass ${passCode} is confirmed
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4eef0;">
        <tr>
            <td align="center" style="padding: 24px 12px;">
                <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 600px; max-width: 600px; background-color: #1a0a10; border-radius: 14px; overflow: hidden;">

                    <tr>
                        <td align="center" bgcolor="#125136" style="background-color: #125136; padding: 26px 28px 22px;">
                            <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 25px; font-weight: bold; letter-spacing: 5px; color: #ffffff;">
                                MRIDANG 2K26
                            </div>
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 11px; letter-spacing: 3px; color: #a7e8c8; padding-top: 7px;">
                                PASS CONFIRMED
                            </div>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 30px 28px 0;">
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 21px; font-weight: bold; color: #ffffff;">
                                Your pass is confirmed
                            </div>
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.6; color: #c9b3b8; padding-top: 10px;">
                                Hi ${fullName}, we&rsquo;ve verified your payment.
                            </div>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 20px 28px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#2a1016" style="background-color: #2a1016; border-radius: 10px;">
                                <tr>
                                    <td align="center" style="padding: 14px 16px;">
                                        <div style="font-family: Arial, Helvetica, sans-serif; font-size: 10px; letter-spacing: 2px; color: #9a8288;">PASS CODE</div>
                                        <div style="font-family: 'Courier New', Courier, monospace; font-size: 21px; font-weight: bold; letter-spacing: 3px; color: #ffffff; padding-top: 6px;">${passCode}</div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 22px 28px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 0 0 7px;">Pass</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 0 0 7px;">${passLabel}</td>
                                </tr>
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #9a8288; padding: 7px 0; border-top: 1px solid #3a1a20;">Members</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: bold; color: #ffffff; padding: 7px 0; border-top: 1px solid #3a1a20;">${memberCount}</td>
                                </tr>
                                <tr>
                                    <td style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #a7e8c8; padding: 9px 0 0; border-top: 2px solid #125136;">Amount paid</td>
                                    <td align="right" style="font-family: Arial, Helvetica, sans-serif; font-size: 19px; font-weight: bold; color: #ffffff; padding: 9px 0 0; border-top: 2px solid #125136;">${amount}</td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 24px 28px 0;">
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 10px; letter-spacing: 2px; color: #9a8288; padding-bottom: 4px;">
                                MEMBERS COVERED
                            </div>
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${buildMemberRowsHtml(
                                members
                            )}
                            </table>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 20px 28px 0; font-family: Arial, Helvetica, sans-serif; font-size: 13px; line-height: 1.7; color: #c9b3b8;">
                            ${stayLine}
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 18px 28px 0; font-family: Arial, Helvetica, sans-serif; font-size: 13px; line-height: 1.7; color: #c9b3b8;">
                            Show this <strong style="color: #ffffff;">pass code</strong> at the
                            gate. The names above will be checked before wristbands are
                            handed out, so everyone listed should arrive together.
                        </td>
                    </tr>

                    <tr>
                        <td align="center" style="padding: 24px 28px 28px; font-family: Georgia, 'Times New Roman', serif; font-size: 15px; color: #ffffff;">
                            See you at Mridang 2k26!
                        </td>
                    </tr>

                    <tr>
                        <td bgcolor="#140508" style="background-color: #140508; padding: 18px 28px;">
                            <div style="font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.6; color: #7d666c;">
                                Indian Institute of Information Technology Una, Himachal Pradesh
                            </div>
                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>
</body>
</html>
        `,
    });
};

export {
    sendOtpEmail,
    sendPasswordResetOtpEmail,
    sendMerchOrderConfirmationEmail,
    sendMerchOrderVerifiedEmail,
    sendEventRegistrationConfirmationEmail,
    sendPassOrderConfirmationEmail,
    sendPassVerifiedEmail,
};
