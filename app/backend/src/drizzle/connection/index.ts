import "dotenv/config";
import fs from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { createLogger } from "../../logique/logging/logger";
import { resolveDatabasePoolMax } from "../database/pool-config";
import { resolveDatabaseConnectionString } from "../database/resolve-database-url";

const log = createLogger("db");

const connectionString = resolveDatabaseConnectionString();
const caPath = process.env.DATABASE_CA_PATH;

if (!connectionString) {
	throw new Error("DATABASE_URL is missing in environment variables");
}

let caCert: Buffer | null = null;

if (process.env.NODE_ENV === "production") {
	if (!caPath || !fs.existsSync(caPath)) {
		throw new Error(`Database CA certificate not found at path: ${caPath}`);
	}
	caCert = fs.readFileSync(caPath);
}

export const pool = new Pool({
	connectionString,
	// Sized by DATABASE_POOL_MAX (validated in pool-config.ts) so tuning the
	// pool never requires a code change.
	max: resolveDatabasePoolMax(),
	keepAlive: true,
	keepAliveInitialDelayMillis: 10_000,
	idleTimeoutMillis: 60_000,
	connectionTimeoutMillis: 5_000,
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
