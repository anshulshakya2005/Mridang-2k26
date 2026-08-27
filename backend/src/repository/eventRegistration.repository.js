import { EventRegistration } from "../models/eventRegistration.model.js";

const createRegistration = async (data) => {
    return EventRegistration.create(data);
};

const findByUserAndEvent = async (userId, eventTitle) => {
    return EventRegistration.findOne({
        user: userId,
        eventTitle,
    }).collation({
        locale: "en",
        strength: 2,
    });
};

const countByEvent = async (eventTitle) => {
    return EventRegistration.countDocuments({
        eventTitle,
    }).collation({
        locale: "en",
        strength: 2,
    });
};

const findByUser = async (userId) => {
    return EventRegistration.find({ user: userId }).sort({
        createdAt: -1,
    });
};

export {
    createRegistration,
    findByUserAndEvent,
    countByEvent,
    findByUser,
};
