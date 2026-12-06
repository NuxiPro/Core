import { afterAll, describe, expect, it, mock } from "bun:test";

const previousEnvironment = {
  apiUrl: process.env.PLUNK_API_URL,
  secretKey: process.env.PLUNK_SECRET_KEY,
  frenchTemplateId: process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID_FR,
  englishTemplateId: process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID_EN,
};
const originalFetch = globalThis.fetch;
const requestBodies: unknown[] = [];
let mockResponseStatus = 200;
let mockResponseBody: unknown = { success: true };

// The client reads environment variables at import time, so set them before
// the dynamic import to isolate this test from the real configuration.
process.env.PLUNK_API_URL = "https://plunk.test";
process.env.PLUNK_SECRET_KEY = "sk_test_placeholder";
process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID_FR = "template-fr";
process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID_EN = "template-en";
globalThis.fetch = mock(async (_input, init) => {
  requestBodies.push(JSON.parse(String(init?.body)));
  return new Response(JSON.stringify(mockResponseBody), {
    status: mockResponseStatus,
  });
});

const { plunk } = await import("../plunk");
const { apiRequest } = await import("../httpClientPlunk");

afterAll(() => {
  globalThis.fetch = originalFetch;
  if (previousEnvironment.apiUrl === undefined)
    delete process.env.PLUNK_API_URL;
  else process.env.PLUNK_API_URL = previousEnvironment.apiUrl;
  if (previousEnvironment.secretKey === undefined)
    delete process.env.PLUNK_SECRET_KEY;
  else process.env.PLUNK_SECRET_KEY = previousEnvironment.secretKey;
  if (previousEnvironment.frenchTemplateId === undefined)
    delete process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID_FR;
  else
    process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID_FR =
      previousEnvironment.frenchTemplateId;
  if (previousEnvironment.englishTemplateId === undefined)
    delete process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID_EN;
  else
    process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID_EN =
      previousEnvironment.englishTemplateId;
  mock.restore();
});

describe("Plunk magic-link payload", () => {
  it("selects the French template and sends the contact locale", async () => {
    await plunk.sendMagicLink(
      "user@example.test",
      "https://app.example.test/verify?token=link-token",
      "fr",
    );

    expect(requestBodies[0]).toEqual({
      to: "user@example.test",
      template: "template-fr",
      data: {
        url: {
          value: "https://app.example.test/verify?token=link-token",
          persistent: false,
        },
        locale: "fr",
      },
    });
  });

  it("selects the English template for English and unknown locales", async () => {
    await plunk.sendMagicLink(
      "user@example.test",
      "https://app.example.test/verify?token=link-token",
      "en",
    );
    await plunk.sendMagicLink(
      "user@example.test",
      "https://app.example.test/verify?token=link-token",
      "unknown",
    );

    expect(requestBodies[1]).toMatchObject({ template: "template-en" });
    expect(requestBodies[2]).toMatchObject({
      template: "template-en",
      data: { locale: "en" },
    });
  });

  it("keeps sensitive response details out of Plunk errors", async () => {
    mockResponseStatus = 400;
    mockResponseBody = {
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Rejected value: user@example.test",
        requestId: "123e4567-e89b-42d3-a456-426614174000",
      },
    };

    let caughtError: unknown;
    try {
      await apiRequest({
        baseUrl: "https://plunk.test",
        endpoint: "/v1/send",
        method: "POST",
        token: "sk_test_placeholder",
        body: {},
      });
    } catch (error) {
      caughtError = error;
    } finally {
      mockResponseStatus = 200;
      mockResponseBody = { success: true };
    }

    expect(caughtError).toBeInstanceOf(Error);
    expect((caughtError as Error).message).toBe(
      "Plunk API request failed (HTTP 400, VALIDATION_ERROR)",
    );
    expect((caughtError as Error).message).not.toContain("user@example.test");
    expect((caughtError as Error).message).not.toContain(
      "123e4567-e89b-42d3-a456-426614174000",
    );
  });
});
