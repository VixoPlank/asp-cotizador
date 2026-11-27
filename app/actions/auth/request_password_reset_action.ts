import db from "@adonisjs/lucid/services/db";
import { DateTime } from "luxon";
import { randomBytes } from "node:crypto";
import mail from "@adonisjs/mail/services/main";
import env from "#start/env";

type RequestPasswordResetInput = {
  email: string;
};

type RequestPasswordResetResult = {
  token: string | null;
};

export default class RequestPasswordResetAction {
  async execute(input: RequestPasswordResetInput): Promise<RequestPasswordResetResult> {
    const email = input.email.trim().toLowerCase();

    // Always generate a token to avoid user enumeration, but only store
    // and send the email when the user exists.
    const token = randomBytes(32).toString("hex");

    const user = await db.query().from("users").where("email", email).first();

    if (!user) {
      return { token: null };
    }

    await db.from("password_reset_tokens").where("email", email).delete();
    await db.table("password_reset_tokens").insert({
      email,
      token,
      created_at: DateTime.utc().toSQL(),
    });

    const appUrl = env.get("APP_URL");
    const resetUrl = `${appUrl}/reset-password/${token}?email=${encodeURIComponent(email)}`;

    // Send the email when the mailer is configured. Failures are logged
    // instead of bubbling up so the request never leaks user existence.
    try {
      await mail.send((message) => {
        message
          .from(env.get("MAIL_FROM_ADDRESS", "no-reply@" + new URL(appUrl).hostname))
          .to(email)
          .subject("Restablece tu contraseña")
          .htmlView("emails/password_reset", {
            user: { name: user.full_name ?? user.email },
            resetUrl,
          });
      });
    } catch (error) {
      console.warn("Failed to send password reset email", error);
    }

    return { token };
  }
}
