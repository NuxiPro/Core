import { createLogger } from "@backend/src/logique/logging/logger";
import { plunk } from "./plunk";

const log = createLogger("email/magic-link");

export const sendEmail = async (
  to: string,
  url: string,
  locale: string = "en",
) => {
  try {
    return await plunk.sendMagicLink(to, url, locale);
  } catch (error) {
    // For HTTP errors, apiRequest retains only the status and error code.
    // Never log the recipient or the URL containing the token.
    log.error("Magic-link email delivery failed", error);
    throw new Error("Magic-link email delivery failed");
  }
};
