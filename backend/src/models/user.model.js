import mongoose, { Schema } from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const userSchema = new Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },

        rollNo: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true,
            match: [
                /^\S+@\S+\.\S+$/,
                "Please enter a valid email address",
            ],
        },

        passwordHash: {
            type: String,
            required: true,
            select: false,
        },

        phone: {
            type: String,
            required: true,
            trim: true,
        },

        college: {
            type: String,
            required: true,
            trim: true,
        },

        role: {
            type: String,
            enum: ["USER", "ADMIN"],
            default: "USER",
        },

        ambassadorStatus: {
            type: String,
            enum: ["NONE", "PENDING", "APPROVED", "REJECTED"],
            default: "NONE",
            index: true,
        },

        ambassadorApplication: {
            type: Schema.Types.ObjectId,
            ref: "CampusAmbassadorApplication",
            default: null,
        },

        ambassadorUsername: {
            type: String,
            lowercase: true,
            trim: true,
            default: "",
        },

        ambassadorGroup: {
            type: String,
            trim: true,
            default: "",
        },

        profileImage: {
            type: String,
            default: null,
        },

        isVerified: {
            type: Boolean,
            default: false,
        },

        refreshToken: {
            type: String,
            default: null,
            select: false,
        },
    },
    {
        timestamps: true,
    }
);

// A bcrypt hash always starts with one of these version
// prefixes. If passwordHash already looks hashed (e.g. it
// was hashed once already while staged in PendingSignup),
// skip re-hashing it - otherwise the stored hash would no
// longer match the user's real password on login.
const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$/;

userSchema.pre("save", async function () {
    if (
        !this.isModified("passwordHash") ||
        !this.passwordHash
    ) {
        return;
    }

    if (BCRYPT_HASH_PATTERN.test(this.passwordHash)) {
        return;
    }

    this.passwordHash = await bcrypt.hash(
        this.passwordHash,
        12
    );
});

userSchema.methods.isPasswordCorrect =
    async function (password) {
        if (!this.passwordHash) {
            return false;
        }

        return bcrypt.compare(
            password,
            this.passwordHash
        );
    };

userSchema.methods.generateAccessToken =
    function () {
        if (!process.env.ACCESS_TOKEN_SECRET) {
            throw new Error(
                "ACCESS_TOKEN_SECRET is not set"
            );
        }

        return jwt.sign(
            {
                id: this._id.toString(),
                email: this.email,
                role: this.role,
            },
            process.env.ACCESS_TOKEN_SECRET,
            {
                expiresIn:
                    process.env.ACCESS_TOKEN_EXPIRY ||
                    "15m",
            }
        );
    };

userSchema.methods.generateRefreshToken =
    function () {
        if (!process.env.REFRESH_TOKEN_SECRET) {
            throw new Error(
                "REFRESH_TOKEN_SECRET is not set"
            );
        }

        return jwt.sign(
            {
                id: this._id.toString(),
                type: "refresh",
            },
            process.env.REFRESH_TOKEN_SECRET,
            {
                expiresIn:
                    process.env.REFRESH_TOKEN_EXPIRY ||
                    "7d",
            }
        );
    };

// Same roll number can exist across different colleges, but
// not twice within the same college. Case-insensitive so
// "IIIT Una" and "iiit una" collide, same for the roll no.
userSchema.index(
    { college: 1, rollNo: 1 },
    {
        unique: true,
        collation: { locale: "en", strength: 2 },
    }
);

export const User =
    mongoose.model("User", userSchema);