import app from "./app";
import { initDB } from "./config/db";
import { env } from "./config/env";
// Locally: start the HTTP server. On Vercel: the exported app is used as the handler.
if (!process.env.VERCEL) {
    initDB()
        .then(() => {
        console.log("Database connected!!");
        app.listen(env.port, () => {
            console.log(`The Express server is running on the port ${env.port}`);
        });
    })
        .catch((error) => {
        console.error("Failed to initialize the database:", error);
        process.exit(1);
    });
}
export default app;
