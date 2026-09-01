import mongoose from "mongoose";
import { asyncHandler } from "../middlewares/asyncHandler.middleware.js";
import { ApiError } from "../utils/apiError.util.js";
import { ApiResponse } from "../utils/apiResponse.util.js";
import { text } from "../utils/text.util.js";
import { CampusAmbassadorApplication } from "../models/campusAmbassadorApplication.model.js";
import { PortalAccount } from "../models/portalAccount.model.js";
import { AmbassadorTask } from "../models/ambassadorTask.model.js";
import { TaskAssignment } from "../models/taskAssignment.model.js";
import { signPortalToken, clearPortalCookie } from "../utils/portalAuth.util.js";
import {
    SUBMISSION_ROOT_FOLDER,
    MAX_PROOF_BYTES,
    ALLOWED_PROOF_FORMATS,
    isCloudinaryConfigured,
    buildProofFolder,
    signProofUpload,
    getProofAsset,
    buildSignedProofUrl,
} from "../utils/cloudinary.util.js";

const publicAccount = (account) => ({
    id: account._id,
    username: account.username,
    role: account.role,
    name: account.name,
    email: account.email,
    college: account.college,
    active: account.active,
    mustChangePassword: account.mustChangePassword,
    points: account.points,
});
const validId = (value) => mongoose.isValidObjectId(value);

/* Submission files are stored as Cloudinary "authenticated" assets, which are NOT
   publicly fetchable — holding the URL is not enough. A short-lived signed URL is
   minted per response so the ambassador and the reviewing coordinator can open the
   file, while a URL that leaks into a log or a shared tab expires quickly.

   Signing happens on read rather than being stored, so the link can never outlive
   its TTL in the database. */
const withSignedFiles = (assignment) => {
    if (!assignment) return assignment;

    const plain = typeof assignment.toObject === "function" ? assignment.toObject() : { ...assignment };
    if (!Array.isArray(plain.submissionFiles) || !plain.submissionFiles.length) return plain;
    if (!isCloudinaryConfigured()) return plain;

    plain.submissionFiles = plain.submissionFiles.map((file) => ({
        ...file,
        /* A single unreadable asset must not fail the whole response, so the URL
           is simply omitted if signing fails. */
        url: (() => {
            try {
                return buildSignedProofUrl(file.publicId);
            } catch {
                return "";
            }
        })(),
    }));

    return plain;
};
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
    /* Required, and enforced here as well as in the form: the client-side
       `required` attribute is trivially bypassed by a direct API call. */
    if (!socialLink) throw new ApiError(400, "A social profile link is required");
    if (socialLink.length > 500) throw new ApiError(400, "Social link must not exceed 500 characters");
    if (!validHttpUrl(socialLink)) throw new ApiError(400, "Social link must use http or https");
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

    /* Any cookie left over from the previous cookie-based scheme is cleared here.
       While it existed it was shared across every tab of the browser, so two
       portal users in two tabs collapsed into a single session. The token is
       returned in the body instead and the client stores it per tab. */
    clearPortalCookie(res);
    return res.status(200).json(
        new ApiResponse(200, { account: publicAccount(account), token }, "Portal login successful")
    );
});

/* ── Password management ─────────────────────────────────────────
   `activate` sets the portal password exactly once and refuses to run
   again, and there was previously no other way to change it. An
   ambassador who forgot their password was locked out permanently, and
   the only admin remedy was deleting the portal account - which cascades
   away their assignments, their application and their points. Losing a
   password should not cost someone their work. */

const MIN_PORTAL_PASSWORD_LENGTH = 8;
const MAX_PORTAL_PASSWORD_LENGTH = 128;

const assertUsablePassword = (password) => {
    if (
        typeof password !== "string" ||
        password.length < MIN_PORTAL_PASSWORD_LENGTH ||
        password.length > MAX_PORTAL_PASSWORD_LENGTH
    ) {
        throw new ApiError(
            400,
            `Password must be ${MIN_PORTAL_PASSWORD_LENGTH} to ${MAX_PORTAL_PASSWORD_LENGTH} characters`
        );
    }
};

/* POST /portal/change-password - requires an active portal session. */
const changePortalPassword = asyncHandler(async (req, res) => {
    const currentPassword = req.body?.currentPassword;
    const newPassword = req.body?.newPassword;

    assertUsablePassword(newPassword);

    const account = await PortalAccount.findById(req.portalAccount._id).select("+passwordHash");
    if (!account) throw new ApiError(404, "Portal account not found");

    /* The current password is re-checked even though the session is
       already authenticated. Holding a session is not consent to change
       a credential: without this, an unattended logged-in tab or a
       stolen token could be upgraded into permanent ownership of the
       account. */
    if (!(await account.isPasswordCorrect(currentPassword))) {
        throw new ApiError(401, "Current password is incorrect");
    }

    account.passwordHash = newPassword;
    account.mustChangePassword = false;
    await account.save();

    return res.status(200).json(new ApiResponse(200, null, "Portal password updated"));
});

/* POST /portal/reset-password - requires the SITE session (`protect`),
   not a portal one, because the whole point is that the portal password
   is lost.

   No second OTP system is needed: an ambassador portal account is linked
   to a site User, and that account already has a working email-OTP reset
   flow. Proving control of the site account therefore proves control of
   the portal account it owns. Coordinators have no linked user and are
   recovered by an admin instead. */
const resetPortalPassword = asyncHandler(async (req, res) => {
    const newPassword = req.body?.newPassword;

    assertUsablePassword(newPassword);

    if (req.user.ambassadorStatus !== "APPROVED") {
        throw new ApiError(403, "Only approved ambassadors have a portal account");
    }

    const account = await PortalAccount.findOne({
        user: req.user._id,
        role: "AMBASSADOR",
    }).select("+passwordHash");
    if (!account) throw new ApiError(404, "Ambassador portal account not found");

    account.passwordHash = newPassword;
    /* Also activates: someone who never finished activation and someone
       who forgot their password need the same thing from here. */
    account.active = true;
    account.mustChangePassword = false;
    await account.save();

    return res.status(200).json(
        new ApiResponse(200, { username: account.username }, "Portal password reset")
    );
});

const portalLogout = asyncHandler(async (req, res) => {
    /* Still clears the legacy cookie so an old browser-wide session cannot
       outlive a logout. The per-tab token is discarded by the client. */
    clearPortalCookie(res);
    return res.status(200).json(new ApiResponse(200, null, "Portal logout successful"));
});

const portalMe = asyncHandler(async (req, res) => res.status(200).json(
    new ApiResponse(200, { account: publicAccount(req.portalAccount) }, "Portal account")
));

const leaderboard = asyncHandler(async (req, res) => {
    /* `username` is deliberately NOT selected. It is the portal LOGIN
       identifier, and this endpoint is readable by every portal user, so
       including it handed out a complete list of valid usernames to try
       against /portal/login. The board only needs to say who is where. */
    const accounts = await PortalAccount.find({ role: "AMBASSADOR", active: true })
        .sort({ points: -1, name: 1 }).select("name college points").lean();
    return res.status(200).json(new ApiResponse(200, { leaderboard: accounts }, "Leaderboard"));
});

const getAmbassadorTasks = asyncHandler(async (req, res) => {
/* `username` is deliberately NOT selected in the ambassador-facing
   populates below. It is the portal LOGIN identifier, and createdBy is a
   COORDINATOR - the higher-privilege account set - so including it handed
   every ambassador a list of coordinator usernames to try against
   /portal/login. A name is all the UI needs to say who set or reviewed a
   task. Same reasoning as the leaderboard select. */
    const assignments = await TaskAssignment.find({ ambassador: req.portalAccount._id })
        .populate({ path: "task", populate: { path: "createdBy", select: "name" } })
        /* Needed by the ambassador's Completed tab, which credits the reviewer.
           Only name and username are exposed — never the reviewer's own account
           fields. */
        .populate("reviewedBy", "name")
        .sort({ createdAt: -1 });
    return res.status(200).json(new ApiResponse(200, { assignments: assignments.map(withSignedFiles) }, "Tasks"));
});

/* Statuses an ambassador can submit work against.

   ASSIGNED is included for rows created BEFORE assignments started landing in
   ACCEPTED. Those tasks would otherwise be permanently unsubmittable now that the
   accept step is gone, since nothing can move them out of ASSIGNED. */
const SUBMITTABLE_STATUSES = ["ASSIGNED", "ACCEPTED", "REVISION_REQUESTED"];

const UPLOADS_UNAVAILABLE_MESSAGE = "File uploads are not configured yet. Please contact the organisers.";
const MAX_SUBMISSION_FILES = 5;

/* Signs a single direct-to-Cloudinary upload for the calling ambassador.

   Mirrors the merch and pass proof flow: the file goes straight from the browser
   to Cloudinary and never passes through this server, so express.json's 1mb limit
   is irrelevant and no multipart handling is needed.

   The public id is generated here and rooted in the ambassador's OWN folder, so a
   caller cannot aim an upload at someone else's path — altering any signed value
   invalidates the signature at Cloudinary's end. */
const createSubmissionUploadSignature = asyncHandler(async (req, res) => {
    if (!isCloudinaryConfigured()) throw new ApiError(503, UPLOADS_UNAVAILABLE_MESSAGE);

    const signature = signProofUpload(req.portalAccount._id.toString(), SUBMISSION_ROOT_FOLDER);
    return res.status(200).json(new ApiResponse(200, signature, "Upload signature issued"));
});

/* Confirms each claimed file actually exists in Cloudinary and sits inside this
   ambassador's folder. Both checks matter: the client could name a path it never
   uploaded, or point at another ambassador's asset. Ownership is compared as a
   string first so an obviously forged path costs no API call. */
const resolveSubmissionFiles = async (rawFiles, portalAccountId) => {
    if (!Array.isArray(rawFiles) || !rawFiles.length) return [];
    if (rawFiles.length > MAX_SUBMISSION_FILES) {
        throw new ApiError(400, `A submission can include at most ${MAX_SUBMISSION_FILES} files`);
    }
    if (!isCloudinaryConfigured()) throw new ApiError(503, UPLOADS_UNAVAILABLE_MESSAGE);

    const expectedPrefix = `${buildProofFolder(portalAccountId, SUBMISSION_ROOT_FOLDER)}/`;
    const seen = new Set();
    const files = [];

    for (const raw of rawFiles) {
        const publicId = text(raw?.publicId);
        if (!publicId || !publicId.startsWith(expectedPrefix)) {
            throw new ApiError(400, "A submitted file could not be verified. Please attach it again.");
        }
        if (seen.has(publicId)) continue;
        seen.add(publicId);

        const asset = await getProofAsset(publicId);
        if (!asset) throw new ApiError(400, "A submitted file was not found. Please attach it again.");
        if (asset.bytes > MAX_PROOF_BYTES) throw new ApiError(400, "Each file must be 10MB or smaller");
        if (asset.format && !ALLOWED_PROOF_FORMATS.includes(asset.format.toLowerCase())) {
            throw new ApiError(400, `Unsupported file type. Allowed: ${ALLOWED_PROOF_FORMATS.join(", ")}`);
        }

        files.push({
            publicId: asset.publicId,
            format: asset.format,
            bytes: asset.bytes,
            /* Display-only, and length-capped because it is client supplied. */
            originalName: text(raw?.originalName).slice(0, 255),
            uploadedAt: new Date(),
        });
    }

    return files;
};

const submitTask = asyncHandler(async (req, res) => {
    if (!validId(req.params.assignmentId)) throw new ApiError(400, "Invalid assignment id");
    const submissionUrl = text(req.body?.submissionUrl);
    const submissionNote = text(req.body?.submissionNote);
    if (submissionUrl && !validHttpUrl(submissionUrl)) throw new ApiError(400, "Submission URL must use http or https");
    if (submissionNote.length > 2000) throw new ApiError(400, "Submission note must not exceed 2000 characters");

    const submissionFiles = await resolveSubmissionFiles(req.body?.submissionFiles, req.portalAccount._id.toString());

    /* A file now counts as evidence on its own, so a link is no longer required
       when something has been uploaded. */
    if (!submissionUrl && !submissionNote && !submissionFiles.length) {
        throw new ApiError(400, "Attach a file, a link or a note");
    }

    const assignment = await TaskAssignment.findOneAndUpdate(
        {
            _id: req.params.assignmentId,
            ambassador: req.portalAccount._id,
            status: { $in: SUBMITTABLE_STATUSES },
        },
        {
            status: "SUBMITTED",
            submissionUrl,
            submissionNote,
            submissionFiles,
            submittedAt: new Date(),
            reviewFeedback: "",
            reviewedAt: null,
            reviewedBy: null,
        },
        { returnDocument: "after", runValidators: true }
    ).populate("task");
    if (!assignment) throw new ApiError(409, "This task is not open for submission");
    return res.status(200).json(new ApiResponse(200, { assignment: withSignedFiles(assignment) }, "Task submitted"));
});

/* ── Open task pool (ambassador view) ────────────────────────────
   Every active OPEN task the ambassador has NOT already claimed. Tasks already
   claimed are excluded because they appear in the ambassador's own task list
   instead, so a claimed task never shows in both places. */
const listOpenTasks = asyncHandler(async (req, res) => {
    const claimed = await TaskAssignment
        .find({ ambassador: req.portalAccount._id })
        .distinct("task");

    const tasks = await AmbassadorTask.find({
        assignmentType: "OPEN",
        active: true,
        _id: { $nin: claimed },
        deadline: { $gt: new Date() },
    })
        .populate("createdBy", "name")
        .sort({ deadline: 1 })
        .lean();

    /* How many ambassadors have already picked each task up. Shown to give a
       sense of competition, and cheap enough as a single grouped query. */
    const counts = await TaskAssignment.aggregate([
        { $match: { task: { $in: tasks.map((task) => task._id) } } },
        { $group: { _id: "$task", count: { $sum: 1 } } },
    ]);
    const countByTask = new Map(counts.map((entry) => [String(entry._id), entry.count]));

    return res.status(200).json(new ApiResponse(200, {
        tasks: tasks.map((task) => ({ ...task, claimCount: countByTask.get(String(task._id)) || 0 })),
    }, "Open tasks"));
});

/* Claiming is an UPSERT guarded by the unique { task, ambassador } index, so two
   simultaneous claims by the same ambassador cannot create two assignments — the
   second is a no-op rather than a duplicate.

   The claim lands in ACCEPTED, not ASSIGNED: the ambassador has opted in by
   claiming, so requiring a second "accept" step would be redundant and would
   leave the task un-submittable until they clicked again. */
const claimOpenTask = asyncHandler(async (req, res) => {
    if (!validId(req.params.taskId)) throw new ApiError(400, "Invalid task id");

    const task = await AmbassadorTask.findOne({
        _id: req.params.taskId,
        assignmentType: "OPEN",
        active: true,
    });
    if (!task) throw new ApiError(404, "Open task not found");
    if (task.deadline <= new Date()) throw new ApiError(409, "This task's deadline has passed");

    const existing = await TaskAssignment.findOne({ task: task._id, ambassador: req.portalAccount._id });
    if (existing) throw new ApiError(409, "You have already claimed this task");

    let assignment;
    try {
        assignment = await TaskAssignment.create({
            task: task._id,
            ambassador: req.portalAccount._id,
            status: "ACCEPTED",
        });
    } catch (error) {
        if (error?.code === 11000) throw new ApiError(409, "You have already claimed this task");
        throw error;
    }

    const populated = await assignment.populate({
        path: "task",
        populate: { path: "createdBy", select: "name" },
    });
    return res.status(201).json(new ApiResponse(201, { assignment: populated }, "Task claimed"));
});

const listAmbassadors = asyncHandler(async (req, res) => {
    const ambassadors = await PortalAccount.find({ role: "AMBASSADOR" })
        .select("username name email college active points user")
        .sort({ name: 1 }).lean();
    return res.status(200).json(new ApiResponse(200, { ambassadors }, "Ambassadors"));
});

/* ── Per-ambassador task breakdown (coordinator view) ────────────
   Who is working on what, and how far along. Restricted to tasks THIS coordinator
   created, matching every other coordinator query — a coordinator should not see
   an ambassador's work for someone else's tasks.

   "Active" vs "completed" is derived from the assignment status rather than
   stored separately, so it cannot drift out of sync with the review flow:
     active    - ASSIGNED, ACCEPTED, SUBMITTED, REVISION_REQUESTED
     completed - APPROVED
     closed    - REJECTED
   REJECTED is counted apart from completed because no points were awarded and
   there is nothing left for the ambassador to do. */
const ACTIVE_STATUSES = ["ASSIGNED", "ACCEPTED", "SUBMITTED", "REVISION_REQUESTED"];

const listAmbassadorProgress = asyncHandler(async (req, res) => {
    const taskIds = await AmbassadorTask.find({ createdBy: req.portalAccount._id }).distinct("_id");

    const assignments = await TaskAssignment.find({ task: { $in: taskIds } })
        .populate("task", "title points deadline assignmentType")
        .populate("ambassador", "username name email college points active")
        .sort({ updatedAt: -1 })
        .lean();

    /* Every active ambassador is listed, including those with no assignment yet,
       so the coordinator can see who is idle rather than only who is busy. */
    const accounts = await PortalAccount.find({ role: "AMBASSADOR", active: true })
        .select("username name email college points")
        .sort({ name: 1 })
        .lean();

    const byAmbassador = new Map(
        accounts.map((account) => [String(account._id), {
            ambassador: account,
            active: [],
            completed: [],
            closed: [],
            pointsEarned: 0,
        }])
    );

    assignments.forEach((assignment) => {
        const key = String(assignment.ambassador?._id);
        if (!key) return;

        /* An ambassador deactivated after being assigned work still has history
           worth showing, so they are added on demand rather than skipped. */
        if (!byAmbassador.has(key)) {
            byAmbassador.set(key, {
                ambassador: assignment.ambassador,
                active: [],
                completed: [],
                closed: [],
                pointsEarned: 0,
            });
        }

        const entry = byAmbassador.get(key);
        const record = {
            assignmentId: assignment._id,
            title: assignment.task?.title || "Removed task",
            points: assignment.task?.points || 0,
            deadline: assignment.task?.deadline || null,
            assignmentType: assignment.task?.assignmentType || "",
            status: assignment.status,
            submittedAt: assignment.submittedAt,
            reviewedAt: assignment.reviewedAt,
            pointsAwarded: assignment.pointsAwarded,
            overdue: Boolean(
                assignment.task?.deadline &&
                ACTIVE_STATUSES.includes(assignment.status) &&
                new Date(assignment.task.deadline) < new Date()
            ),
        };

        if (assignment.status === "APPROVED") {
            entry.completed.push(record);
            entry.pointsEarned += assignment.pointsAwarded || 0;
        } else if (assignment.status === "REJECTED") {
            entry.closed.push(record);
        } else {
            entry.active.push(record);
        }
    });

    /* Busiest first so the coordinator sees where the work actually sits, with
       name as a stable tiebreaker. */
    const ambassadors = [...byAmbassador.values()].sort((a, b) =>
        (b.active.length + b.completed.length) - (a.active.length + a.completed.length) ||
        a.ambassador.name.localeCompare(b.ambassador.name)
    );

    return res.status(200).json(new ApiResponse(200, { ambassadors }, "Ambassador progress"));
});

const createTask = asyncHandler(async (req, res) => {
    const title = text(req.body?.title);
    const description = text(req.body?.description);
    const points = Number(req.body?.points);
    const deadline = new Date(req.body?.deadline);
    const assignmentType = text(req.body?.assignmentType).toUpperCase();
    const selectedIds = Array.isArray(req.body?.selectedAmbassadors)
        ? [...new Set(req.body.selectedAmbassadors.map(String))]
        : [];
    if (!title || title.length > 200) throw new ApiError(400, "Title is required and must not exceed 200 characters");
    if (!description || description.length > 3000) throw new ApiError(400, "Description is required and must not exceed 3000 characters");
    if (!Number.isInteger(points) || points < 1 || points > 10000) throw new ApiError(400, "Points must be a positive integer up to 10000");
    if (Number.isNaN(deadline.getTime()) || deadline <= new Date()) throw new ApiError(400, "Deadline must be a valid future date");
    if (!["ALL", "SELECTED", "OPEN"].includes(assignmentType)) throw new ApiError(400, "assignmentType must be ALL, SELECTED or OPEN");
    if (assignmentType === "SELECTED" && (!selectedIds.length || selectedIds.some((id) => !validId(id)))) throw new ApiError(400, "Valid selected ambassador ids are required");

    /* OPEN tasks are stored with no assignments at all. Ambassadors see them in
       their open-tasks pool and each claim creates a single assignment, so there
       is nothing to fan out here. */
    if (assignmentType === "OPEN") {
        const openTask = await AmbassadorTask.create({
            title, description, points, deadline, createdBy: req.portalAccount._id,
            assignmentType, selectedAmbassadors: [],
        });
        const populatedOpen = await openTask.populate("createdBy", "name username");
        return res.status(201).json(
            new ApiResponse(201, { task: populatedOpen, assignmentsCreated: 0 }, "Open task created")
        );
    }

    const accountFilter = { role: "AMBASSADOR", active: true };
    if (assignmentType === "SELECTED") accountFilter._id = { $in: selectedIds };
    const ambassadors = await PortalAccount.find(accountFilter).select("_id");
    if (!ambassadors.length) throw new ApiError(400, "No approved active ambassadors match this assignment");
    if (assignmentType === "SELECTED" && ambassadors.length !== selectedIds.length) throw new ApiError(400, "Every selected account must be an active ambassador");

    const task = await AmbassadorTask.create({
        title, description, points, deadline, createdBy: req.portalAccount._id,
        assignmentType,
        selectedAmbassadors: assignmentType === "SELECTED" ? ambassadors.map((a) => a._id) : [],
    });
    try {
        /* Directed assignments land in ACCEPTED, not ASSIGNED. A task a
           coordinator hands out is not optional, so there is no opt-in step for
           the ambassador to take — the work is theirs and is immediately
           submittable. ASSIGNED remains in the enum for historical rows created
           before this change. */
        await TaskAssignment.bulkWrite(
            ambassadors.map((ambassador) => ({
                updateOne: {
                    filter: { task: task._id, ambassador: ambassador._id },
                    update: { $setOnInsert: { status: "ACCEPTED" } },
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

/* ── Open tasks this coordinator created ─────────────────────────
   Scoped to createdBy so one coordinator never sees another's pool, matching
   every other coordinator query. Each task carries its claimants so the
   coordinator can see what has been picked up and what is still unclaimed. */
const listCoordinatorOpenTasks = asyncHandler(async (req, res) => {
    const tasks = await AmbassadorTask.find({
        createdBy: req.portalAccount._id,
        assignmentType: "OPEN",
    }).sort({ createdAt: -1 }).lean();

    const assignments = await TaskAssignment.find({ task: { $in: tasks.map((task) => task._id) } })
        .populate("ambassador", "username name points")
        .select("task ambassador status submittedAt")
        .lean();

    const byTask = new Map();
    assignments.forEach((assignment) => {
        const key = String(assignment.task);
        if (!byTask.has(key)) byTask.set(key, []);
        byTask.get(key).push(assignment);
    });

    return res.status(200).json(new ApiResponse(200, {
        tasks: tasks.map((task) => {
            const claims = byTask.get(String(task._id)) || [];
            return { ...task, claims, claimCount: claims.length };
        }),
    }, "Coordinator open tasks"));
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
        .populate("ambassador", "username name email college points")
        .populate("reviewedBy", "username name")
        .sort({ updatedAt: -1 });
    return res.status(200).json(new ApiResponse(200, { assignments: assignments.map(withSignedFiles) }, "Submissions"));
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
                .populate("task").populate("ambassador", "username name points");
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
        .populate("task").populate("ambassador", "username name points").populate("reviewedBy", "username name");
    return res.status(200).json(new ApiResponse(200, { assignment: result }, "Submission reviewed"));
});

export {
    apply, getApplication, activate, portalLogin, portalLogout, portalMe, leaderboard,
    changePortalPassword, resetPortalPassword,
    getAmbassadorTasks, submitTask, createSubmissionUploadSignature,
    listOpenTasks, claimOpenTask, listAmbassadors, listAmbassadorProgress,
    createTask, listCoordinatorTasks, listCoordinatorOpenTasks, listSubmissions,
    reviewSubmission,
};
