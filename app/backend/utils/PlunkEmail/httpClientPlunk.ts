type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

interface RequestOptions {
  baseUrl: string;
  endpoint: string;
  method: HttpMethod;
  token: string;
  body?: unknown;
}

/** Shared payload shape for direct Plunk transactional sends. */
export interface TransactionalEmailEvent {
  to: string;
  template: string;
  subscribed?: boolean;
  data?: Record<string, unknown>;
}

const token = process.env.PLUNK_SECRET_KEY;
const frenchTemplate = process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID_FR;
const englishTemplate = process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID_EN;

// Configuration is read once when this module is loaded.
export const PLUNK_TOKEN: string = token ?? "";
export const PLUNK_MAGIC_LINK_TEMPLATE_ID_FR: string = frenchTemplate ?? "";
export const PLUNK_MAGIC_LINK_TEMPLATE_ID_EN: string = englishTemplate ?? "";

// Keep only the machine-readable code; Plunk messages and response bodies may
// contain recipient data or magic-link values.
// Parsed JSON is untrusted: narrow it to a non-null, non-array object first.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getSafeApiErrorCode(payload: unknown): string | undefined {
  const apiError = isRecord(payload) ? payload.error : undefined;
  const code = isRecord(apiError) ? apiError.code : undefined;
  // Plunk error codes are uppercase identifiers; reject arbitrary server text.
  return typeof code === "string" && /^[A-Z0-9_]{1,64}$/.test(code)
    ? code
    : undefined;
}

export async function apiRequest<T>({
  baseUrl,
  endpoint,
  method,
  token,
  body,
}: RequestOptions): Promise<T> {
  const requestInit: RequestInit = {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  };

  if (body !== undefined) {
    requestInit.body = JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}${endpoint}`, requestInit);

  if (!res.ok) {
    // Keep raw response bodies out of errors because magic-link.ts logs failures.
    const errorPayload: unknown = await res.json().catch(() => undefined);
    const errorCode = getSafeApiErrorCode(errorPayload);
    const details = errorCode ? `, ${errorCode}` : "";
    throw new Error(
      `Plunk API request failed (HTTP ${res.status}${details})`,
    );
  }

  return res.json() as Promise<T>;
}
