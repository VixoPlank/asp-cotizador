import { inject } from "@adonisjs/core";
import type { HttpContext } from "@adonisjs/core/http";
import LoginUserAction from "#actions/auth/login_user_action";
import { loginValidator, showLoginValidator } from "#validators/session";

@inject()
export default class SessionController {
  constructor(protected loginUser: LoginUserAction) {}

  async create(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(showLoginValidator);
    const returnTo = payload.returnTo ?? "/";

    // If already authenticated, redirect
    if (await ctx.auth.check()) {
      return ctx.response.redirect().toPath(returnTo);
    }

    return ctx.inertia.render("auth/login", { returnTo });
  }

  async store({ request, auth, response, session }: HttpContext) {
    const payload = await request.validateUsing(loginValidator);

    try {
      const { user } = await this.loginUser.execute({
        email: payload.email,
        password: payload.password,
      });

      await auth.use("web").login(user, payload.remember ?? false);

      return response.redirect().toPath(payload.returnTo ?? "/");
    } catch {
      session.flash("error", "Credenciales inválidas");
      return response.redirect().back();
    }
  }

  async destroy({ auth, response, session }: HttpContext) {
    await auth.use("web").logout();
    session.flash("success", "Sesión cerrada");
    return response.redirect().toRoute("session.create");
  }
}
