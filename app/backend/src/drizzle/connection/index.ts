import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { createLogger } from "../../logique/logging/logger";
import fs from "node:fs";
import { resolveDatabaseConnectionString } from "../database/resolve-database-url";

const log = createLogger("db");

const connectionString = resolveDatabaseConnectionString();
const caPath = process.env.DATABASE_CA_PATH ;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing in environment variables");
}

let caCert: Buffer | null = null;

if (process.env.NODE_ENV === 'production') {
  if (!caPath || !fs.existsSync(caPath)) {
    throw new Error(`Database CA certificate not found at path: ${caPath}`)
  }
  caCert = fs.readFileSync(caPath)
}

export const pool = new Pool({
  connectionString,
  max: 10,
  min: 2,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
  idleTimeoutMillis: 60000,
  connectionTimeoutMillis: 5000,
  ...(caCert && {
    ssl: {
      rejectUnauthorized: true,
      ca: caCert,
    },
  }),
});

pool.on("error", (err: Error & { code?: string }) => {
  log.error("Pool error", { message: err.message, code: err.code });
});

pool
  .connect()
  .then((client) => {
    log.info("DB connection OK");
    client.release();
  })
  .catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    log.error("DB connection FAIL", { message });
    process.exit(1);
  });

export const db = drizzle(pool);
