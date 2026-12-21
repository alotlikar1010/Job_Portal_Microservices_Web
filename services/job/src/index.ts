import "dotenv/config";
import app from "./app.js";
import { sql } from "./utils/db.js";

async function start() {
  if (!process.env.JWT_SEC || !process.env.PORT) {
    throw new Error("JWT_SEC and PORT are required");
  }
  await sql`SELECT 1 FROM companies, jobs, applications LIMIT 0`;
  app.listen(process.env.PORT, () => console.log("Listening on port", process.env.PORT));
}

start().catch(() => {
  console.error("Startup failed. Check environment variables and database/001_portal.sql");
  process.exitCode = 1;
});
