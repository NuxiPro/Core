import {
	boolean,
	integer,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export const langEnum = pgEnum("lang", ["fr", "en"]);
export const themeEnum = pgEnum("theme", ["light", "dark"]);
export const archiveModeEnum = pgEnum("archive_mode", ["instant", "time"]);

export const userSetting = pgTable(
	"user_setting",
	{
		id: uuid("id").defaultRandom().primaryKey().notNull(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		theme: themeEnum("theme").default("dark").notNull(),
		emailNotifications: boolean("email_notifications").default(false).notNull(),
		language: langEnum("language").default("en").notNull(),
		archiveMode: archiveModeEnum("archive_mode").default("instant").notNull(),
		archiveDelayDays: integer("archive_delay_days"),
		archiveDueDate: timestamp("archive_due_date", {
			mode: "date",
			withTimezone: true,
		})
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", {
			mode: "date",
			withTimezone: true,
		})
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(table) => [uniqueIndex("user_setting_userId_uniq").on(table.userId)],
);

export const userConsent = pgTable(
	"user_consent",
	{
		id: uuid("id").defaultRandom().primaryKey().notNull(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		termsAcceptedAt: timestamp("terms_accepted_at", {
			mode: "date",
			withTimezone: true,
		}).notNull(),
		termsVersion: text("terms_version").notNull(),
	},
	(table) => [
		uniqueIndex("user_consent_userId_version_uniq").on(
			table.userId,
			table.termsVersion,
		),
	],
);
