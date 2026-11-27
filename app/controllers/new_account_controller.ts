import { inject } from "@adonisjs/core";
import type { HttpContext } from "@adonisjs/core/http";
import RegisterUserAction from "#actions/auth/register_user_action";
import { signupValidator } from "#validators/user";

@inject()
export default class NewAccountController {
  constructor(protected registerUser: RegisterUserAction) {}

  async create({ inertia, auth, response }: HttpContext) {
    if (await auth.check()) {
      return response.redirect().toRoute("home");
    }
    return inertia.render("auth/signup", {});
  }

  async store({ request, auth, response, session }: HttpContext) {
    const payload = await request.validateUsing(signupValidator);

    try {
      const { user } = await this.registerUser.execute({
        email: payload.email,
        password: payload.password,
        fullName: payload.fullName ?? null,
      });

      await auth.use("web").login(user);

      session.flash("success", "Cuenta creada correctamente");
      return response.redirect().toRoute("home");
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("already taken")) {
        session.flash("error", "El correo ya está registrado");
        return response.redirect().back();
      }
      throw error;
    }
  }
}
