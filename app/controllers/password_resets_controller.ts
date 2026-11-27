import { inject } from "@adonisjs/core";
import type { HttpContext } from "@adonisjs/core/http";
import RequestPasswordResetAction from "#actions/auth/request_password_reset_action";
import ResetPasswordAction from "#actions/auth/reset_password_action";
import { forgotPasswordValidator, resetPasswordValidator } from "#validators/password_reset";

@inject()
export default class PasswordResetsController {
  constructor(
    protected requestReset: RequestPasswordResetAction,
    protected resetPassword: ResetPasswordAction,
  ) {}

  async create({ inertia }: HttpContext) {
    return inertia.render("auth/forgot-password", {});
  }

  async store({ request, response, session }: HttpContext) {
    const payload = await request.validateUsing(forgotPasswordValidator);

    await this.requestReset.execute({ email: payload.email });

    session.flash(
      "success",
      "Si el correo existe, recibirás un enlace para restablecer tu contraseña",
    );
    return response.redirect().back();
  }

  async edit({ inertia, request }: HttpContext) {
    const token = request.param("token") as string;
    const email = request.qs().email as string | undefined;
    return inertia.render("auth/reset-password", { token, email });
  }

  async update({ request, response, session }: HttpContext) {
    const payload = await request.validateUsing(resetPasswordValidator);

    try {
      await this.resetPassword.execute(payload);
      session.flash("success", "Contraseña restablecida. Ya puedes iniciar sesión");
      return response.redirect().toRoute("session.create");
    } catch (error) {
      const message = error instanceof Error ? error.message : null;
      session.flash("error", message ?? "Token inválido o expirado");
      return response.redirect().back();
    }
  }
}
