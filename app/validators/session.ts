import vine from "@vinejs/vine";

export const showLoginValidator = vine.compile(
  vine.object({
    returnTo: vine.string().trim().optional(),
  }),
);

export const loginValidator = vine.compile(
  vine.object({
    email: vine.string().email().normalizeEmail().trim(),
    password: vine.string().minLength(8),
    remember: vine.boolean().optional(),
    returnTo: vine.string().trim().optional(),
  }),
);
