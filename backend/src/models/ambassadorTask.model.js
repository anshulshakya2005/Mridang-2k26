import mongoose, { Schema } from "mongoose";

const ambassadorTaskSchema = new Schema(
    {
        title: { type: String, required: true, trim: true, maxlength: 200 },
        description: { type: String, required: true, trim: true, maxlength: 3000 },
        points: { type: Number, required: true, min: 1, max: 10000, validate: Number.isInteger },
        deadline: { type: Date, required: true },
        createdBy: { type: Schema.Types.ObjectId, ref: "PortalAccount", required: true },
        assignmentType: { type: String, enum: ["ALL", "GROUP", "SELECTED"], required: true },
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
