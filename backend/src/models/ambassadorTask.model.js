import mongoose, { Schema } from "mongoose";

const ambassadorTaskSchema = new Schema(
    {
        title: { type: String, required: true, trim: true, maxlength: 200 },
        description: { type: String, required: true, trim: true, maxlength: 3000 },
        points: { type: Number, required: true, min: 1, max: 10000, validate: Number.isInteger },
        deadline: { type: Date, required: true },
        createdBy: { type: Schema.Types.ObjectId, ref: "PortalAccount", required: true },
        /* OPEN tasks are created without any assignment. They sit in a pool that
           every active ambassador can see and claim; the TaskAssignment row is
           created at claim time rather than up front. The other three types are
           pushed to specific ambassadors when the task is created. */
        assignmentType: { type: String, enum: ["ALL", "GROUP", "SELECTED", "OPEN"], required: true },
        group: { type: String, trim: true, default: "" },
        selectedAmbassadors: [{ type: Schema.Types.ObjectId, ref: "PortalAccount" }],
        active: { type: Boolean, default: true, index: true },
    },
    { timestamps: true }
);

ambassadorTaskSchema.pre("validate", function () {
    if (this.deadline && this.isNew && this.deadline <= new Date()) {
        this.invalidate("deadline", "Deadline must be in the future");
    }
});

export const AmbassadorTask = mongoose.model("AmbassadorTask", ambassadorTaskSchema);
