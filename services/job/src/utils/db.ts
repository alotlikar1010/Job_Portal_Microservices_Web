import dotenv from "dotenv";
import { connect, envPath } from "../../../database/client.cjs";

dotenv.config({ quiet: true });
const local = dotenv.config({ path: envPath, quiet: true });
export const sql = connect(local.parsed?.DATABASE_URL ?? process.env.DATABASE_URL);
