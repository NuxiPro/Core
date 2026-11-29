import "dotenv/config";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { resolveDatabaseConfig } from "../src/drizzle/database/resolve-database-url";
import { createLogger } from "../src/logique/logging/logger";

const log = createLogger("migrate");

// Same connection resolution as the backend
const { connectionString, logConfig } = resolveDatabaseConfig();
const caPath = process.env.DATABASE_CA_PATH;

if (!caPath || !fs.existsSync(caPath)) {
  throw new Error(`Database CA certificate not found at path: ${caPath}`);
}

// Resolved from this file's location, not from the current working directory
const migrationsFolder = fileURLToPath(
  new URL("../drizzle", import.meta.url),
);

const pool = new Pool({
  connectionString,
  max: 2,
  connectionTimeoutMillis: 10_000,
  ssl: { rejectUnauthorized: true, ca: fs.readFileSync(caPath) },
});

try {
  await migrate(drizzle(pool), {
    migrationsFolder,
    migrationsTable: "journal",
    migrationsSchema: "drizzle",
  });

  console.log("Migrations applied");
} catch (err) {
  log.error("Migrations failed", {
    message: err instanceof Error ? err.message : String(err),
    code: (err as { code?: string }).code,
  });
  process.exitCode = 1;
} finally {
  await pool.end();
}
