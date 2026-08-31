import mongoose, { Schema } from "mongoose";
import bcrypt from "bcrypt";

const portalAccountSchema = new Schema(
    {
        username: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
        passwordHash: {
            type: String,
            select: false,
            required() { return this.role === "COORDINATOR" || this.active; },
        },
        role: { type: String, enum: ["AMBASSADOR", "COORDINATOR"], required: true, index: true },
        user: { type: Schema.Types.ObjectId, ref: "User", unique: true, sparse: true, default: undefined },
        name: { type: String, required: true, trim: true },
        email: { type: String, lowercase: true, trim: true, default: "" },
        college: { type: String, trim: true, default: "" },
        group: { type: String, trim: true, default: "" },
        active: { type: Boolean, default: false, index: true },
        mustChangePassword: { type: Boolean, default: true },
        points: { type: Number, min: 0, default: 0 },
    },
    { timestamps: true }
);

const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$/;

portalAccountSchema.pre("save", async function () {
    if (!this.isModified("passwordHash") || !this.passwordHash || BCRYPT_HASH_PATTERN.test(this.passwordHash)) return;
    this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
});

portalAccountSchema.methods.isPasswordCorrect = async function (password) {
    return Boolean(this.passwordHash) && bcrypt.compare(password, this.passwordHash);
};

export const PortalAccount = mongoose.model("PortalAccount", portalAccountSchema);
