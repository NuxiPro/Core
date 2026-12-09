import { createLogger } from "../logging/logger";
import {
	type Lang,
	type LanguageSource,
	StepDefaultSettings,
	StepDefaultWorkspace,
} from "./01-ensure-default-data";

export async function seedAccountDefaults(user: {
	id: string;
	email: string;
	language?: Lang;
	languageSource?: LanguageSource;
}) {
	const log = createLogger("init user account");
	log.info("Start init user account");
	// One await for both seeds: the two INSERTs target different tables and
	// don't depend on each other, so they run concurrently — wall time is
	// one round trip, not two. Promise.all (not allSettled) so a failure
	// propagates to the caller's catch and actually gets logged.
	await Promise.all([StepDefaultSettings(user), StepDefaultWorkspace(user)]);
}
