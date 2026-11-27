import vine from "@vinejs/vine";

export const forgotPasswordValidator = vine.compile(
  vine.object({
    email: vine.string().email().normalizeEmail().trim(),
  }),
);

export const resetPasswordValidator = vine.compile(
  vine.object({
    token: vine.string().trim(),
    email: vine.string().email().normalizeEmail().trim(),
    password: vine.string().minLength(8).maxLength(64).confirmed({
      confirmationField: "passwordConfirmation",
    }),
  }),
);
