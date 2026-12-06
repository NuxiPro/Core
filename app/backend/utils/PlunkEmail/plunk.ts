import {
  apiRequest,
  PLUNK_MAGIC_LINK_TEMPLATE_ID_EN,
  PLUNK_MAGIC_LINK_TEMPLATE_ID_FR,
  PLUNK_TOKEN,
  type TransactionalEmailEvent,
} from "./httpClientPlunk";

// PLUNK_API_URL is the API origin; callers provide the endpoint path.
const BASE_URL = process.env.PLUNK_API_URL as string;

export const plunk = {
  // Other transactional emails provide their own template and data.
  sendTransactional: (data: TransactionalEmailEvent) =>
    apiRequest({
      baseUrl: BASE_URL,
      endpoint: "/v1/send",
      method: "POST",
      token: PLUNK_TOKEN,
      body: data,
    }),

  sendMagicLink: (to: string, url: string, locale: string = "en") => {
    // Only French and English templates are configured; unsupported locales
    // fall back to English so the template and contact locale stay consistent.
    const resolvedLocale = locale.toLowerCase().startsWith("fr")
      ? "fr"
      : "en";

    return apiRequest({
      baseUrl: BASE_URL,
      endpoint: "/v1/send",
      method: "POST",
      token: PLUNK_TOKEN,
      body: {
        to,
        template:
          resolvedLocale === "fr"
            ? PLUNK_MAGIC_LINK_TEMPLATE_ID_FR
            : PLUNK_MAGIC_LINK_TEMPLATE_ID_EN,
        data: {
          // The link contains a one-time token; never persist it on the contact.
          url: {
            value: url,
            persistent: false,
          },
          // Plunk requires locale to be a string; primitive values are persisted.
          locale: resolvedLocale,
        },
      } satisfies TransactionalEmailEvent,
    });
  },
};
