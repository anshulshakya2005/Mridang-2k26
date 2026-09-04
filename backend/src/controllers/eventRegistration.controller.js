import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { validateEventRegistrationInput } from "../utils/validateEventRegistrationInput.util.js";
import { text } from "../utils/text.util.js";
import { sendEventRegistrationConfirmationEmail } from "../utils/mailer.util.js";

import {
    createRegistration,
    findByUserAndEvent,
    countByEvent,
} from "../repository/eventRegistration.repository.js";

const DUPLICATE_KEY_ERROR_CODE = 11000;

/**
 * POST /api/registrations
 * Requires `protect` - registers the authenticated user for a
 * (frontend-hardcoded) event. Contact fields are always taken
 * from req.user, never from the request body, so they can't
 * be spoofed even via a direct API call.
 */
const registerForEvent = asyncHandler(async (req, res) => {
    const errors = validateEventRegistrationInput(req.body);

    if (errors.length > 0) {
        throw new ApiError(400, errors[0], errors);
    }

    const eventTitle = text(req.body.eventTitle);

    const existingRegistration = await findByUserAndEvent(
        req.user._id,
        eventTitle
    );

    if (existingRegistration) {
        throw new ApiError(
            409,
            "You have already registered for this event"
        );
    }

    let registration;

    try {
        registration = await createRegistration({
            user: req.user._id,
            eventTitle,
            teamName: text(req.body.teamName),
            firstName: text(req.body.firstName),
            middleName: text(req.body.middleName),
            lastName: text(req.body.lastName),
            email: req.user.email,
            phone: req.user.phone,
            college: req.user.college,
            rollNo: req.user.rollNo,
            numberOfMembers: Number(req.body.numberOfMembers),
            performanceLink: text(req.body.performanceLink),
            message: text(req.body.message),
            referralCode: text(req.body.referralCode),
        });
    } catch (error) {
        if (error?.code === DUPLICATE_KEY_ERROR_CODE) {
            throw new ApiError(
                409,
                "You have already registered for this event"
            );
        }

        throw error;
    }

    // Best-effort and deliberately NOT awaited - the registration is
    // already persisted, so a slow or flaky SMTP handshake must not
    // hold the HTTP response open. Awaiting this left the client stuck
    // on "submitting" for as long as the mail server took to answer.
    sendEventRegistrationConfirmationEmail(req.user.email, {
        fullName: req.user.name,
        eventTitle,
    })
        .then(() => {
            console.log(
                `Registration confirmation email sent to ${req.user.email} for ${eventTitle}`
            );
        })
        .catch((error) => {
            console.error(
                "Failed to send registration confirmation email:",
                error.message
            );
        });

    return res.status(201).json(
        new ApiResponse(
            201,
            {
                id: registration._id,
                eventTitle: registration.eventTitle,
                status: registration.status,
                paymentStatus: registration.paymentStatus,
            },
            "Registration successful"
        )
    );
});

/**
 * GET /api/registrations/count/:eventTitle
 * Requires `protect` - returns how many people have registered
 * for the given event title. Any logged-in user can check this;
 * it does not expose any personal data.
 */
const getEventRegistrationCount = asyncHandler(async (req, res) => {
    const eventTitle = text(req.params.eventTitle);

    if (!eventTitle) {
        throw new ApiError(400, "Event title is required");
    }

    const count = await countByEvent(eventTitle);

    return res.status(200).json(
        new ApiResponse(200, { eventTitle, count }, "Registration count")
    );
});

export {
    registerForEvent,
    getEventRegistrationCount,
};
