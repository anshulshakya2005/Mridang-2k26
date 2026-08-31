import mongoose, { Schema } from "mongoose";

const taskAssignmentSchema = new Schema(
    {
        task: { type: Schema.Types.ObjectId, ref: "AmbassadorTask", required: true, index: true },
        ambassador: { type: Schema.Types.ObjectId, ref: "PortalAccount", required: true, index: true },
        status: {
            type: String,
            enum: ["ASSIGNED", "ACCEPTED", "SUBMITTED", "REVISION_REQUESTED", "APPROVED", "REJECTED"],
            default: "ASSIGNED",
            index: true,
        },
        submissionUrl: { type: String, trim: true, default: "" },
        submissionNote: { type: String, trim: true, maxlength: 2000, default: "" },

        /* Uploaded proof (image or PDF) attached to a submission, alongside or
           instead of a link. Files go straight from the browser to Cloudinary as
           "authenticated" assets, so only the identifiers are stored here and the
           file itself is never publicly fetchable — the coordinator views it
           through a short-lived signed URL.

           A capped array rather than a single field: a submission is often a set
           of screenshots. */
        submissionFiles: {
            type: [{
                publicId: { type: String, required: true, trim: true },
                format: { type: String, trim: true, default: "" },
                bytes: { type: Number, min: 0, default: 0 },
                originalName: { type: String, trim: true, maxlength: 255, default: "" },
                uploadedAt: { type: Date, default: Date.now },
            }],
            default: [],
            validate: {
                validator: (files) => files.length <= 5,
                message: "A submission can include at most 5 files",
            },
        },
        submittedAt: { type: Date, default: null },
        reviewFeedback: { type: String, trim: true, maxlength: 2000, default: "" },
        reviewedAt: { type: Date, default: null },
        reviewedBy: { type: Schema.Types.ObjectId, ref: "PortalAccount", default: null },
        pointsAwarded: { type: Number, min: 0, default: 0 },
    },
    { timestamps: true }
);

taskAssignmentSchema.index({ task: 1, ambassador: 1 }, { unique: true });

export const TaskAssignment = mongoose.model("TaskAssignment", taskAssignmentSchema);
