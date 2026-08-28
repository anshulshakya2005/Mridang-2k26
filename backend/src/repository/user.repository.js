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

/**
 * Replaces a user's password with the given plaintext value.
 *
 * Deliberately loads the document and save()s it rather than
 * using findByIdAndUpdate: the bcrypt pre("save") hook does not
 * run on findOneAndUpdate, so an update would store the password
 * in plaintext. Existing sessions are also invalidated, since a
 * password reset should log out anyone holding an old refresh
 * token.
 */
const updateUserPassword = async (userId, plainPassword) => {
    const user = await User.findById(userId).select(
        "+passwordHash +refreshToken"
    );

    if (!user) {
        return null;
    }

    // Assigned as plaintext on purpose - the pre-save hook
    // hashes it at cost 12 and skips values already hashed.
    user.passwordHash = plainPassword;
    user.refreshToken = null;

    await user.save();

    return user;
};

export {
    createUser,
    findUserByEmail,
    findUserByEmailWithSecrets,
    findUserById,
    findUserByIdWithSecrets,
    findUserByCollegeAndRollNo,
    setRefreshToken,
    updateUserPassword,
};
