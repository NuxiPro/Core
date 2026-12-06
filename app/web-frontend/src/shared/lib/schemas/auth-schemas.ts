import z from "zod";

export type LoginValidationMessages = {
  emailRequired: string;
  emailInvalid: string;
  emailTooLong: string;
};

export function createLoginSchema(messages: LoginValidationMessages) {
  return z.object({
    email: z
      .string()
      .trim()
      .min(1, { message: messages.emailRequired })
      .email({ message: messages.emailInvalid })
      .max(255, { message: messages.emailTooLong }),
  });
}

export type LoginFields = z.infer<ReturnType<typeof createLoginSchema>>;
