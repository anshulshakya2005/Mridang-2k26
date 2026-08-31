import mongoose from "mongoose";
import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { CampusAmbassadorApplication } from "../models/campusAmbassadorApplication.model.js";
import { PortalAccount } from "../models/portalAccount.model.js";
import { AmbassadorTask } from "../models/ambassadorTask.model.js";
import { TaskAssignment } from "../models/taskAssignment.model.js";
import { signPortalToken, setPortalCookie, clearPortalCookie } from "../utils/portalAuth.util.js";

const text = (value) => typeof value === "string" ? value.trim() : "";
const publicAccount = (account) => ({
    id: account._id,
    username: account.username,
    role: account.role,
    name: account.name,
    email: account.email,
    college: account.college,
    group: account.group,
    active: account.active,
    mustChangePassword: account.mustChangePassword,
    points: account.points,
});
const validId = (value) => mongoose.isValidObjectId(value);
const validHttpUrl = (value) => {
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
};

const apply = asyncHandler(async (req, res) => {
    if (req.user.ambassadorApplication || req.user.ambassadorStatus !== "NONE") {
        throw new ApiError(409, "An ambassador application already exists for this user");
    }
    const motivation = text(req.body?.motivation);
    const experience = text(req.body?.experience);
    const socialLink = text(req.body?.socialLink);
    const availability = text(req.body?.availability);
    if (motivation.length < 20 || motivation.length > 1500) throw new ApiError(400, "Motivation must be 20 to 1500 characters");
    if (experience.length > 1000) throw new ApiError(400, "Experience must not exceed 1000 characters");
    if (socialLink.length > 500) throw new ApiError(400, "Social link must not exceed 500 characters");
    if (socialLink && !validHttpUrl(socialLink)) throw new ApiError(400, "Social link must use http or https");
    if (!availability || availability.length > 300) throw new ApiError(400, "Availability is required and must not exceed 300 characters");
    let application;
    try {
        application = await CampusAmbassadorApplication.create({
            user: req.user._id,
            name: req.user.name,
            email: req.user.email,
            phone: req.user.phone,
            college: req.user.college,
            rollNo: req.user.rollNo,
            motivation,
            experience,
            socialLink,
            availability,
        });
        await req.user.updateOne({
            ambassadorStatus: "PENDING",
            ambassadorApplication: application._id,
        });
    } catch (error) {
        if (error?.code === 11000) throw new ApiError(409, "An ambassador application already exists for this user");
        throw error;
    }
    return res.status(201).json(new ApiResponse(201, { application }, "Application submitted"));
});

const getApplication = asyncHandler(async (req, res) => {
    const application = await CampusAmbassadorApplication.findOne({ user: req.user._id });
    if (application) {
        if (!req.user.ambassadorApplication || req.user.ambassadorStatus === "NONE") {
            await req.user.updateOne({
                ambassadorApplication: application._id,
                ambassadorStatus: application.status,
            });
        }
        return res.status(200).json(new ApiResponse(200, { application }, "Application"));
    }
    return res.status(200).json(new ApiResponse(200, { application: null }, "No application found"));
});

const activate = asyncHandler(async (req, res) => {
    const password = req.body?.password;
    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
        throw new ApiError(400, "Password must be 8 to 128 characters");
    }
    if (req.user.ambassadorStatus !== "APPROVED") throw new ApiError(403, "Only approved ambassadors can activate their portal account");

    const account = await PortalAccount.findOne({ user: req.user._id }).select("+passwordHash");
    if (!account || account.role !== "AMBASSADOR") throw new ApiError(404, "Ambassador portal account not found");
    if (account.active) throw new ApiError(409, "Portal account is already active");
    account.passwordHash = password;
    account.active = true;
    account.mustChangePassword = false;
    await account.save();
    return res.status(200).json(new ApiResponse(200, { account: publicAccount(account) }, "Portal account activated"));
});

const portalLogin = asyncHandler(async (req, res) => {
    const username = text(req.body?.username).toLowerCase();
    const password = req.body?.password;
    if (!username || username.length > 40 || typeof password !== "string" || !password || password.length > 128) {
        throw new ApiError(400, "A valid username and password are required");
    }
    const account = await PortalAccount.findOne({ username }).select("+passwordHash");
    if (!account) throw new ApiError(401, "Invalid username or password");
    if (!account.active) throw new ApiError(403, account.role === "AMBASSADOR" ? "Ambassador account has not been activated" : "Portal account is inactive");
    if (!(await account.isPasswordCorrect(password))) throw new ApiError(401, "Invalid username or password");
    const token = signPortalToken(account);
    setPortalCookie(res, token);
    return res.status(200).json(new ApiResponse(200, { account: publicAccount(account) }, "Portal login successful"));
});

const portalLogout = asyncHandler(async (req, res) => {
    clearPortalCookie(res);
    return res.status(200).json(new ApiResponse(200, null, "Portal logout successful"));
});

const portalMe = asyncHandler(async (req, res) => res.status(200).json(
    new ApiResponse(200, { account: publicAccount(req.portalAccount) }, "Portal account")
));

const leaderboard = asyncHandler(async (req, res) => {
    const accounts = await PortalAccount.find({ role: "AMBASSADOR", active: true })
        .sort({ points: -1, name: 1 }).select("username name college group points").lean();
    return res.status(200).json(new ApiResponse(200, { leaderboard: accounts }, "Leaderboard"));
});

const getAmbassadorTasks = asyncHandler(async (req, res) => {
    const assignments = await TaskAssignment.find({ ambassador: req.portalAccount._id })
        .populate({ path: "task", populate: { path: "createdBy", select: "name username" } })
        .sort({ createdAt: -1 });
    return res.status(200).json(new ApiResponse(200, { assignments }, "Tasks"));
});

const acceptTask = asyncHandler(async (req, res) => {
    if (!validId(req.params.assignmentId)) throw new ApiError(400, "Invalid assignment id");
    const assignment = await TaskAssignment.findOneAndUpdate(
        { _id: req.params.assignmentId, ambassador: req.portalAccount._id, status: "ASSIGNED" },
        { status: "ACCEPTED" },
        { returnDocument: "after" }
    ).populate("task");
    if (!assignment) throw new ApiError(409, "Only an assigned task can be accepted");
    return res.status(200).json(new ApiResponse(200, { assignment }, "Task accepted"));
});

const submitTask = asyncHandler(async (req, res) => {
    if (!validId(req.params.assignmentId)) throw new ApiError(400, "Invalid assignment id");
    const submissionUrl = text(req.body?.submissionUrl);
    const submissionNote = text(req.body?.submissionNote);
    if (submissionUrl && !validHttpUrl(submissionUrl)) throw new ApiError(400, "Submission URL must use http or https");
    if (!submissionUrl && !submissionNote) throw new ApiError(400, "A submission URL or note is required");
    if (submissionNote.length > 2000) throw new ApiError(400, "Submission note must not exceed 2000 characters");
    const assignment = await TaskAssignment.findOneAndUpdate(
        {
            _id: req.params.assignmentId,
            ambassador: req.portalAccount._id,
            status: { $in: ["ACCEPTED", "REVISION_REQUESTED"] },
        },
        {
            status: "SUBMITTED",
            submissionUrl,
            submissionNote,
            submittedAt: new Date(),
            reviewFeedback: "",
            reviewedAt: null,
            reviewedBy: null,
        },
        { returnDocument: "after", runValidators: true }
    ).populate("task");
    if (!assignment) throw new ApiError(409, "Only accepted tasks or revision requests can be submitted");
    return res.status(200).json(new ApiResponse(200, { assignment }, "Task submitted"));
});

const listAmbassadors = asyncHandler(async (req, res) => {
    const ambassadors = await PortalAccount.find({ role: "AMBASSADOR" })
        .select("username name email college group active points user")
        .sort({ name: 1 }).lean();
    return res.status(200).json(new ApiResponse(200, { ambassadors }, "Ambassadors"));
});

const createTask = asyncHandler(async (req, res) => {
    const title = text(req.body?.title);
    const description = text(req.body?.description);
    const points = Number(req.body?.points);
    const deadline = new Date(req.body?.deadline);
    const assignmentType = text(req.body?.assignmentType).toUpperCase();
    const group = text(req.body?.group);
    const selectedIds = Array.isArray(req.body?.selectedAmbassadors)
        ? [...new Set(req.body.selectedAmbassadors.map(String))]
        : [];
    if (!title || title.length > 200) throw new ApiError(400, "Title is required and must not exceed 200 characters");
    if (!description || description.length > 3000) throw new ApiError(400, "Description is required and must not exceed 3000 characters");
    if (!Number.isInteger(points) || points < 1 || points > 10000) throw new ApiError(400, "Points must be a positive integer up to 10000");
    if (Number.isNaN(deadline.getTime()) || deadline <= new Date()) throw new ApiError(400, "Deadline must be a valid future date");
    if (!["ALL", "GROUP", "SELECTED"].includes(assignmentType)) throw new ApiError(400, "assignmentType must be ALL, GROUP or SELECTED");
    if (group.length > 100) throw new ApiError(400, "Group must not exceed 100 characters");
    if (assignmentType === "GROUP" && !group) throw new ApiError(400, "Group is required for GROUP assignment");
    if (assignmentType === "SELECTED" && (!selectedIds.length || selectedIds.some((id) => !validId(id)))) throw new ApiError(400, "Valid selected ambassador ids are required");

    const accountFilter = { role: "AMBASSADOR", active: true };
    if (assignmentType === "GROUP") accountFilter.group = group;
    if (assignmentType === "SELECTED") accountFilter._id = { $in: selectedIds };
    const ambassadors = await PortalAccount.find(accountFilter).select("_id");
    if (!ambassadors.length) throw new ApiError(400, "No approved active ambassadors match this assignment");
    if (assignmentType === "SELECTED" && ambassadors.length !== selectedIds.length) throw new ApiError(400, "Every selected account must be an active ambassador");

    const task = await AmbassadorTask.create({
        title, description, points, deadline, createdBy: req.portalAccount._id,
        assignmentType, group: assignmentType === "GROUP" ? group : "",
        selectedAmbassadors: assignmentType === "SELECTED" ? ambassadors.map((a) => a._id) : [],
    });
    try {
        await TaskAssignment.bulkWrite(
            ambassadors.map((ambassador) => ({
                updateOne: {
                    filter: { task: task._id, ambassador: ambassador._id },
                    update: { $setOnInsert: { status: "ASSIGNED" } },
                    upsert: true,
                },
            })),
            { ordered: false }
        );
    } catch (error) {
        await Promise.all([
            TaskAssignment.deleteMany({ task: task._id }),
            AmbassadorTask.deleteOne({ _id: task._id }),
        ]);
        throw error;
    }
    const populated = await task.populate("createdBy", "name username");
    return res.status(201).json(new ApiResponse(201, { task: populated, assignmentsCreated: ambassadors.length }, "Task created"));
});

const listCoordinatorTasks = asyncHandler(async (req, res) => {
    const tasks = await AmbassadorTask.aggregate([
        { $match: { createdBy: req.portalAccount._id } },
        { $lookup: { from: "taskassignments", localField: "_id", foreignField: "task", as: "assignments" } },
        { $addFields: { assignmentCount: { $size: "$assignments" } } },
        { $project: { assignments: 0 } },
        { $sort: { createdAt: -1 } },
    ]);
    return res.status(200).json(new ApiResponse(200, { tasks }, "Coordinator tasks"));
});

const listSubmissions = asyncHandler(async (req, res) => {
    const taskIds = await AmbassadorTask.find({ createdBy: req.portalAccount._id }).distinct("_id");
    const filter = { task: { $in: taskIds } };
    const status = text(req.query?.status).toUpperCase();
    if (status) {
        if (!["ASSIGNED", "ACCEPTED", "SUBMITTED", "REVISION_REQUESTED", "APPROVED", "REJECTED"].includes(status)) throw new ApiError(400, "Invalid submission status");
        filter.status = status;
    }
    const assignments = await TaskAssignment.find(filter)
        .populate("task", "title points deadline active")
        .populate("ambassador", "username name email college group points")
        .populate("reviewedBy", "username name")
        .sort({ updatedAt: -1 });
    return res.status(200).json(new ApiResponse(200, { assignments }, "Submissions"));
});

const reviewSubmission = asyncHandler(async (req, res) => {
    if (!validId(req.params.assignmentId)) throw new ApiError(400, "Invalid assignment id");
    const action = text(req.body?.action).toUpperCase();
    const feedback = text(req.body?.feedback);
    if (!["APPROVE", "REJECT", "REVISION"].includes(action)) throw new ApiError(400, "Action must be APPROVE, REJECT or REVISION");
    if (feedback.length > 2000) throw new ApiError(400, "Feedback must not exceed 2000 characters");
    if (["REJECT", "REVISION"].includes(action) && !feedback) throw new ApiError(400, "Feedback is required for rejection or revision");

    const assignment = await TaskAssignment.findById(req.params.assignmentId).populate("task");
    if (!assignment) throw new ApiError(404, "Assignment not found");
    if (String(assignment.task.createdBy) !== String(req.portalAccount._id)) throw new ApiError(403, "This task belongs to another coordinator");

    if (action === "APPROVE") {
        if (assignment.status === "APPROVED") {
            const existing = await TaskAssignment.findById(assignment._id)
                .populate("task").populate("ambassador", "username name group points");
            return res.status(200).json(new ApiResponse(200, { assignment: existing }, "Submission already approved"));
        }
        if (assignment.status !== "SUBMITTED") throw new ApiError(409, "Only submitted work can be approved");
        const points = assignment.task.points;
        const session = await mongoose.startSession();
        try {
            await session.withTransaction(async () => {
                const claimed = await TaskAssignment.findOneAndUpdate(
                    { _id: assignment._id, status: "SUBMITTED", pointsAwarded: 0 },
                    {
                        status: "APPROVED", pointsAwarded: points, reviewFeedback: feedback,
                        reviewedAt: new Date(), reviewedBy: req.portalAccount._id,
                    },
                    { returnDocument: "after", session }
                );
                if (!claimed) throw new ApiError(409, "Submission was already reviewed");
                const awarded = await PortalAccount.updateOne(
                    { _id: claimed.ambassador, role: "AMBASSADOR" },
                    { $inc: { points } },
                    { session }
                );
                if (awarded.matchedCount !== 1) throw new ApiError(404, "Ambassador account not found");
            });
        } finally {
            await session.endSession();
        }
    } else {
        if (assignment.status !== "SUBMITTED") throw new ApiError(409, "Only submitted work can be reviewed");
        const status = action === "REJECT" ? "REJECTED" : "REVISION_REQUESTED";
        const updated = await TaskAssignment.findOneAndUpdate(
            { _id: assignment._id, status: "SUBMITTED" },
            { status, reviewFeedback: feedback, reviewedAt: new Date(), reviewedBy: req.portalAccount._id },
            { returnDocument: "after" }
        );
        if (!updated) throw new ApiError(409, "Submission was already reviewed");
    }
    const result = await TaskAssignment.findById(assignment._id)
        .populate("task").populate("ambassador", "username name group points").populate("reviewedBy", "username name");
    return res.status(200).json(new ApiResponse(200, { assignment: result }, "Submission reviewed"));
});

export {
    apply, getApplication, activate, portalLogin, portalLogout, portalMe, leaderboard,
    getAmbassadorTasks, acceptTask, submitTask, listAmbassadors, createTask,
    listCoordinatorTasks, listSubmissions, reviewSubmission,
};
