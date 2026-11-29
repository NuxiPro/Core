import { defineConfig } from "drizzle-kit";
import "dotenv/config";
import fs from "node:fs";
import { resolveDatabaseConnectionString } from "./src/drizzle/database/resolve-database-url"

const url = resolveDatabaseConnectionString();
if (!url) throw new Error("DATABASE_URL is required");

const caPath = process.env.DATABASE_CA_PATH;
if (!caPath) throw new Error("DATABASE_CA_PATH is required");

if (!fs.existsSync(caPath)) {
  throw new Error(`Database CA certificate not found at path: ${caPath} (cwd: ${process.cwd()})`);
}

const caCert = fs.readFileSync(caPath);

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/drizzle/schemas/index.ts",
  dbCredentials: {
    url,
    ssl: {
      rejectUnauthorized: true,
      ca: caCert,
    },
  },
  verbose: true,
  migrations: {
    table: "journal",
    schema: "drizzle",
  },
});
