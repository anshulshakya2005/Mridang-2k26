import dns from "node:dns";
import mongoose from "mongoose";

import { MerchOrder } from "../models/merchOrder.model.js";

/*
 * Mongoose only ever CREATES indexes - it never edits one that already
 * exists. So when an index's options change, the old definition stays
 * live in Mongo and quietly wins.
 *
 * MerchOrder hit exactly that: payment.reference went from
 * `unique` to `unique + sparse` when the UTR field was dropped from
 * checkout, and payment.proof.etag went from plain to `unique` to
 * replace it as the anti-reuse guard. Without reconciling, the stale
 * non-sparse index would reject the SECOND order that has no UTR,
 * because both would carry a null reference.
 *
 * syncIndexes() drops indexes that are no longer in the schema and
 * rebuilds the rest. It is scoped to this one model on purpose: run
 * across every model it would also drop any index added by hand
 * outside the schemas.
 */
const syncMerchOrderIndexes = async () => {
    try {
        await MerchOrder.syncIndexes();
    } catch (error) {
        // Not fatal. The app still serves; the duplicate guards just
        // may not be in their intended shape, so make it loud.
        console.error(
            "Failed to sync MerchOrder indexes:",
            error.message
        );
    }
};

const configureDnsServers = () => {
    const servers = process.env.DNS_SERVERS
        ?.split(",")
        .map((server) => server.trim())
        .filter(Boolean);

    if (servers?.length) {
        dns.setServers(servers);
    }
};

export const connectDB = async () => {
    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
        throw new Error("MONGODB_URI is not set in the environment");
    }

    configureDnsServers();

    try {
        const connection = await mongoose.connect(mongoUri);

        console.log(
            `MongoDB connected: ${connection.connection.host}`
        );

        await syncMerchOrderIndexes();
    } catch (error) {
        console.error(
            "MongoDB connection failed:",
            error.message
        );

        throw error;
    }
};