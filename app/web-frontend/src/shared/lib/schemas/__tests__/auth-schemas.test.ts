import { describe, expect, it } from "vite-plus/test";
import { createLoginSchema } from "../auth-schemas";

const frenchSchema = createLoginSchema({
  emailRequired: "Adresse e-mail requise",
  emailInvalid: "Adresse e-mail invalide",
  emailTooLong: "Adresse e-mail trop longue",
});

const englishSchema = createLoginSchema({
  emailRequired: "Email address required",
  emailInvalid: "Invalid email address",
  emailTooLong: "Email address too long",
});

describe("createLoginSchema", () => {
  it("accepts a valid email", () => {
    const result = frenchSchema.safeParse({ email: "user@example.com" });
    expect(result.success).toBe(true);
  });

  it("uses the active locale for validation messages", () => {
    const frenchResult = frenchSchema.safeParse({ email: "" });
    const englishResult = englishSchema.safeParse({ email: "" });

    expect(frenchResult.success).toBe(false);
    expect(englishResult.success).toBe(false);
    if (!frenchResult.success && !englishResult.success) {
      expect(frenchResult.error.issues[0].message).toBe(
        "Adresse e-mail requise",
      );
      expect(englishResult.error.issues[0].message).toBe(
        "Email address required",
      );
    }
  });

  it("returns the translated invalid-email message", () => {
    const result = frenchSchema.safeParse({ email: "not-an-email" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("Adresse e-mail invalide");
    }
  });

  it("returns the translated too-long message", () => {
    const result = frenchSchema.safeParse({ email: `${"a".repeat(250)}@x.com` });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        "Adresse e-mail trop longue",
      );
    }
  });
});
