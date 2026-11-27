/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used to define the HTTP routes.
|
*/

import { middleware } from "#start/kernel";
import { throttle } from "#start/limiter";
import { controllers } from "#generated/controllers";
import router from "@adonisjs/core/services/router";

router
  .get("/health", async ({ response }) => {
    return response.status(200).json({ status: "ok" });
  })
  .as("health");

router.on("/").renderInertia("home", {}).as("home");

router
  .group(() => {
    router.get("signup", [controllers.NewAccount, "create"]);
    router.post("signup", [controllers.NewAccount, "store"]).use(throttle);

    router.get("login", [controllers.Session, "create"]);
    router.post("login", [controllers.Session, "store"]).use(throttle);

    router.get("forgot-password", [controllers.PasswordResets, "create"]);
    router.post("forgot-password", [controllers.PasswordResets, "store"]).use(throttle);

    router.get("reset-password/:token", [controllers.PasswordResets, "edit"]);
    router.post("reset-password", [controllers.PasswordResets, "update"]).use(throttle);
  })
  .use(middleware.guest());

router
  .group(() => {
    router.post("logout", [controllers.Session, "destroy"]);
  })
  .use(middleware.auth());
