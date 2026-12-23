import { defineConfig } from "drizzle-kit";
import "dotenv/config";
import { resolveDatabaseConnectionString } from "./src/drizzle/database/resolve-database-url";

const url = resolveDatabaseConnectionString();
if (!url) throw new Error("DATABASE_URL is required");

export default defineConfig({
	dialect: "postgresql",
	schema: "./src/drizzle/schemas/index.ts",
	dbCredentials: {
		url,
	},
	verbose: true,
	migrations: {
		table: "journal",
		schema: "drizzle",
	},
});
