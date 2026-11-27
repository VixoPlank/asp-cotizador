import db from "@adonisjs/lucid/services/db";
import User from "#models/user";
import { DateTime } from "luxon";

type ResetPasswordInput = {
  email: string;
  token: string;
  password: string;
};

type ResetPasswordResult = {
  user: User;
};

export default class ResetPasswordAction {
  async execute(input: ResetPasswordInput): Promise<ResetPasswordResult> {
    const email = input.email.trim().toLowerCase();

    const record = await db
      .query()
      .from("password_reset_tokens")
      .where("email", email)
      .where("token", input.token)
      .first();

    if (!record) {
      throw new Error("Token de restablecimiento inválido o expirado");
    }

    const createdAt = DateTime.fromJSDate(new Date(record.created_at));
    if (DateTime.utc().diff(createdAt, "hours").hours > 1) {
      await db.from("password_reset_tokens").where("email", email).delete();
      throw new Error("El token de restablecimiento ha expirado");
    }

    const user = await User.findByOrFail("email", email);

    /**
     * Assign the plain password: the AuthFinder mixin on the User
     * model hashes it via its beforeSave hook. Pre-hashing here
     * would store a double hash that can never be verified.
     */
    user.password = input.password;
    await user.save();

    await db.from("password_reset_tokens").where("email", email).delete();

    return { user };
  }
}
