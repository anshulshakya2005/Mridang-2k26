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
