import mongoose from "mongoose";
import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { CampusAmbassadorApplication } from "../models/campusAmbassadorApplication.model.js";
import { PortalAccount } from "../models/portalAccount.model.js";
import { User } from "../models/user.model.js";

const text = (value) => typeof value === "string" ? value.trim() : "";
const slug = (value) => text(value).toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 18);

const nextUsername = async (name, rollNo) => {
    const root = `${slug(name).slice(0, 12) || "ambassador"}${slug(rollNo).slice(-6)}`.slice(0, 24);
    for (let suffix = 0; suffix < 1000; suffix += 1) {
        const candidate = suffix ? `${root}${suffix}` : root;
        if (!(await PortalAccount.exists({ username: candidate }))) return candidate;
    }
    throw new ApiError(409, "Could not generate a unique portal username");
};

const listApplications = asyncHandler(async (req, res) => {
    const filter = {};
    const status = text(req.query?.status).toUpperCase();
    if (status) {
        if (!["PENDING", "APPROVED", "REJECTED"].includes(status)) throw new ApiError(400, "Invalid application status");
        filter.status = status;
    }
    const applications = await CampusAmbassadorApplication.find(filter)
        .populate("user", "name email phone college rollNo ambassadorStatus ambassadorUsername ambassadorGroup")
        .sort({ createdAt: -1 });
    return res.status(200).json(new ApiResponse(200, { applications }, "Ambassador applications"));
});

const reviewApplication = asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid application id");
    const action = text(req.body?.action).toUpperCase();
    const reviewNote = text(req.body?.reviewNote);
    const group = text(req.body?.group);
    if (!["APPROVE", "REJECT"].includes(action)) throw new ApiError(400, "Action must be APPROVE or REJECT");
    if (reviewNote.length > 1000) throw new ApiError(400, "Review note must not exceed 1000 characters");
    if (group.length > 100) throw new ApiError(400, "Group must not exceed 100 characters");
    if (action === "APPROVE" && !group) throw new ApiError(400, "Group is required when approving an ambassador");

    const application = await CampusAmbassadorApplication.findById(req.params.id);
    if (!application) throw new ApiError(404, "Application not found");
    if (application.status !== "PENDING") {
        const account = application.status === "APPROVED"
            ? await PortalAccount.findOne({ user: application.user })
            : null;
        return res.status(200).json(new ApiResponse(200, { application, username: account?.username || null }, "Application was already reviewed"));
    }

    if (action === "REJECT") {
        const claimed = await CampusAmbassadorApplication.findOneAndUpdate(
            { _id: application._id, status: "PENDING" },
            { status: "REJECTED", reviewNote, reviewedAt: new Date(), reviewedBy: req.admin.username },
            { returnDocument: "after" }
        );
        if (!claimed) throw new ApiError(409, "Application was already reviewed");
        await User.updateOne({ _id: application.user }, { ambassadorStatus: "REJECTED" });
        return res.status(200).json(new ApiResponse(200, { application: claimed }, "Application rejected"));
    }

    let account = await PortalAccount.findOne({ user: application.user });
    if (!account) {
        const username = await nextUsername(application.name, application.rollNo);
        try {
            account = await PortalAccount.create({
                username,
                role: "AMBASSADOR",
                user: application.user,
                name: application.name,
                email: application.email,
                college: application.college,
                group,
                active: false,
                mustChangePassword: true,
            });
        } catch (error) {
            if (error?.code === 11000) {
                account = await PortalAccount.findOne({ user: application.user });
                if (!account) throw new ApiError(409, "Portal username collision; retry approval");
            } else throw error;
        }
    }

    const claimed = await CampusAmbassadorApplication.findOneAndUpdate(
        { _id: application._id, status: "PENDING" },
        { status: "APPROVED", reviewNote, reviewedAt: new Date(), reviewedBy: req.admin.username },
        { returnDocument: "after" }
    );
    if (!claimed) {
        const current = await CampusAmbassadorApplication.findById(application._id);
        if (current?.status !== "APPROVED") throw new ApiError(409, "Application was already reviewed");
    }
    await User.updateOne(
        { _id: application.user },
        { ambassadorStatus: "APPROVED", ambassadorApplication: application._id, ambassadorUsername: account.username, ambassadorGroup: account.group }
    );
    return res.status(200).json(new ApiResponse(200, { application: claimed || application, username: account.username }, "Application approved"));
});

const createCoordinator = asyncHandler(async (req, res) => {
    const username = text(req.body?.username).toLowerCase();
    const password = req.body?.password;
    const name = text(req.body?.name);
    const group = text(req.body?.group);
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new ApiError(400, "Username must be 3-40 lowercase letters, numbers, dots, underscores or hyphens");
    if (typeof password !== "string" || password.length < 8 || password.length > 128) throw new ApiError(400, "Password must be 8 to 128 characters");
    if (!name || name.length > 150) throw new ApiError(400, "Name is required and must not exceed 150 characters");
    if (!group || group.length > 100) throw new ApiError(400, "Group is required and must not exceed 100 characters");
    try {
        const account = await PortalAccount.create({ username, passwordHash: password, role: "COORDINATOR", name, group, active: true, mustChangePassword: false });
        const coordinator = {
            id: account._id, username: account.username, role: account.role,
            name: account.name, email: account.email, college: account.college,
            group: account.group, active: account.active,
            mustChangePassword: account.mustChangePassword, points: account.points,
        };
        return res.status(201).json(new ApiResponse(201, { coordinator }, "Coordinator created"));
    } catch (error) {
        if (error?.code === 11000) throw new ApiError(409, "Portal username already exists");
        throw error;
    }
});

const listCoordinators = asyncHandler(async (req, res) => {
    const coordinators = await PortalAccount.find({ role: "COORDINATOR" }).sort({ createdAt: -1 });
    return res.status(200).json(new ApiResponse(200, { coordinators }, "Coordinators"));
});

export { listApplications, reviewApplication, createCoordinator, listCoordinators };
