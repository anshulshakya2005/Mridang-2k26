import mongoose, { Schema } from "mongoose";

const campusAmbassadorApplicationSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, lowercase: true, trim: true },
        phone: { type: String, required: true, trim: true },
        college: { type: String, required: true, trim: true },
        rollNo: { type: String, required: true, trim: true },
        motivation: { type: String, required: true, trim: true, minlength: 20, maxlength: 1500 },
        experience: { type: String, trim: true, maxlength: 1000, default: "" },
        /* Required for new applications. No `default` because a default would let a
           blank value satisfy the requirement.

           Existing rows with an empty socialLink are unaffected: reviews use
           findOneAndUpdate, which does not re-run required validators on fields it
           is not touching, so this cannot block approving an older application. */
        socialLink: { type: String, required: true, trim: true, maxlength: 500 },
        availability: { type: String, required: true, trim: true, maxlength: 300 },
        status: { type: String, enum: ["PENDING", "APPROVED", "REJECTED"], default: "PENDING", index: true },
        reviewNote: { type: String, trim: true, maxlength: 1000, default: "" },
        reviewedAt: { type: Date, default: null },
        reviewedBy: { type: String, trim: true, default: "" },
    },
    { timestamps: true }
);

export const CampusAmbassadorApplication = mongoose.model(
    "CampusAmbassadorApplication",
    campusAmbassadorApplicationSchema
);
