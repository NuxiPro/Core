import { afterAll, describe, expect, it, mock } from "bun:test";

const previousEnvironment = {
  apiUrl: process.env.PLUNK_API_URL,
  secretKey: process.env.PLUNK_SECRET_KEY,
  templateId: process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID,
};
const originalFetch = globalThis.fetch;
const requestBodies: unknown[] = [];

process.env.PLUNK_API_URL = "https://plunk.test";
process.env.PLUNK_SECRET_KEY = "sk_test_placeholder";
process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID = "template-test";
globalThis.fetch = mock(async (_input, init) => {
  requestBodies.push(JSON.parse(String(init?.body)));
  return new Response(JSON.stringify({ success: true }), { status: 200 });
});

const { plunk } = await import("../plunk");

afterAll(() => {
  globalThis.fetch = originalFetch;
  if (previousEnvironment.apiUrl === undefined)
    delete process.env.PLUNK_API_URL;
  else process.env.PLUNK_API_URL = previousEnvironment.apiUrl;
  if (previousEnvironment.secretKey === undefined)
    delete process.env.PLUNK_SECRET_KEY;
  else process.env.PLUNK_SECRET_KEY = previousEnvironment.secretKey;
  if (previousEnvironment.templateId === undefined)
    delete process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID;
  else
    process.env.PLUNK_MAGIC_LINK_TEMPLATE_ID = previousEnvironment.templateId;
  mock.restore();
});

describe("Plunk magic-link payload", () => {
  it("sends the language as a non-persistent template variable", async () => {
    await plunk.sendMagicLink(
      "user@example.test",
      "https://app.example.test/verify?token=link-token",
      "fr",
    );

    expect(requestBodies[0]).toEqual({
      to: "user@example.test",
      template: "template-test",
      data: {
        url: {
          value: "https://app.example.test/verify?token=link-token",
          persistent: false,
        },
        lang: {
          value: "fr",
          persistent: false,
        },
      },
    });
  });
});
