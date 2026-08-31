import "dotenv/config";

import app from "./app.js";
import {
    connectDB,
} from "./configs/db.config.js";
import { validatePortalAuthConfig } from "./utils/portalAuth.util.js";

const PORT =
    Number(
        process.env.PORT
    ) || 5000;

const startServer =
    async () => {
        try {
            validatePortalAuthConfig();
            await connectDB();

            app.listen(
                PORT,
                () => {
                    console.log(
                        `Server running on port ${PORT}`
                    );
                }
            );
        } catch (error) {
            console.error(
                "Failed to start server:",
                error.message
            );

            process.exit(1);
        }
    };

startServer();