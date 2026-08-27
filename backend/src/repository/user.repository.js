import { User } from "../models/user.model.js";

const createUser = async (data) => {
    const {
        fullName,
        rollNo,
        college,
        email,
        phone,
        passwordHash,
    } = data;

    return User.create({
        name: fullName,
        rollNo,
        college,
        email,
        phone,
        passwordHash,
        isVerified: true,
    });
};

const findUserByEmail = async (email) => {
    return User.findOne({ email });
};

// passwordHash and refreshToken are select:false on the
// schema, so callers that need to check a password or persist
// a refresh token must explicitly opt back in to them.
const findUserByEmailWithSecrets = async (email) => {
    return User.findOne({ email }).select(
        "+passwordHash +refreshToken"
    );
};

const findUserById = async (userId) => {
    return User.findById(userId);
};

const findUserByIdWithSecrets = async (userId) => {
    return User.findById(userId).select(
        "+passwordHash +refreshToken"
    );
};

const findUserByCollegeAndRollNo = async (college, rollNo) => {
    return User.findOne({ college, rollNo }).collation({
        locale: "en",
        strength: 2,
    });
};

const setRefreshToken = async (userId, refreshToken) => {
    return User.findByIdAndUpdate(
        userId,
        { refreshToken },
        { returnDocument: "after" }
    );
};

export {
    createUser,
    findUserByEmail,
    findUserByEmailWithSecrets,
    findUserById,
    findUserByIdWithSecrets,
    findUserByCollegeAndRollNo,
    setRefreshToken,
};
