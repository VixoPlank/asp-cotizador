import type { HttpContext } from "@adonisjs/core/http";
import type { NextFn } from "@adonisjs/core/types/http";
import UserTransformer from "#transformers/user_transformer";
import type { ToastAction } from "#extensions/http_context";
import BaseInertiaMiddleware from "@adonisjs/inertia/inertia_middleware";

export default class InertiaMiddleware extends BaseInertiaMiddleware {
  share(ctx: HttpContext) {
    /**
     * The share method is called everytime an Inertia page is rendered. In
     * certain cases, a page may get rendered before the session middleware
     * or the auth middleware are executed. For example: During a 404 request.
     *
     * In that case, we must always assume that HttpContext is not fully hydrated
     * with all the properties
     */
    const { session, auth } = ctx as Partial<HttpContext>;

    /**
     * Fetching the first error from the flash messages. Session flash errors
     * (set with `session.flash("error", ...)` or `ctx.toast()`) take priority
     * over non-validation exception messages.
     */
    const errorsBag = session?.flashMessages.get("errorsBag") ?? {};
    const bagError: string | undefined = Object.keys(errorsBag)
      .filter((code) => code !== "E_VALIDATION_ERROR")
      .map((code) => errorsBag[code])[0];

    const flashError = session?.flashMessages.get("error") as string | undefined;

    /**
     * Data shared with all Inertia pages. Make sure you are using
     * transformers for rich data-types like Models.
     */
    return {
      errors: ctx.inertia.always(this.getValidationErrors(ctx)),
      flash: ctx.inertia.always({
        error: flashError ?? bagError,
        success: session?.flashMessages.get("success") as string | undefined,
        warning: session?.flashMessages.get("warning") as string | undefined,
        info: session?.flashMessages.get("info") as string | undefined,
        toastAction: session?.flashMessages.get("toastAction") as ToastAction | undefined,
      }),
      user: ctx.inertia.always(auth?.user ? UserTransformer.transform(auth.user) : undefined),
    };
  }

  async handle(ctx: HttpContext, next: NextFn) {
    await this.init(ctx);

    const output = await next();
    this.dispose(ctx);

    return output;
  }
}

declare module "@adonisjs/inertia/types" {
  type MiddlewareSharedProps = InferSharedProps<InertiaMiddleware>;
  export interface SharedProps extends MiddlewareSharedProps {}
}
