---
name: adonisjs-error-handling
description: Use when writing or refactoring AdonisJS error handling, try/catch blocks, custom exceptions, exception handlers, controller errors, API errors, Inertia/form feedback, logging/reporting, validation failures, authorization/auth failures, not-found behavior, or domain error flows. Enforces framework-native exception handling instead of scattered manual responses.
---

# AdonisJS Error Handling

AdonisJS has centralized exception handling. Let framework and domain exceptions bubble to the global exception handler unless you need a specific recovery path. Do not wrap every controller in broad `try/catch` blocks.

This follows the AdonisJS exception handling guide: errors are caught by `app/exceptions/handler.ts`, `handle` converts errors to HTTP responses, `report` logs or reports errors, validation/auth/authorization exceptions are handled through content negotiation, and production debug output must not leak internals.

## Prime rule

Use exceptions for failure paths, and let AdonisJS convert them to HTTP responses.

Do not return ad-hoc error objects from controllers when a framework exception, custom exception, Bouncer authorization failure, validation failure, or model `firstOrFail`/`findOrFail` already expresses the failure.

```ts
// ✅ Correct
const payload = await request.validateUsing(updatePostValidator);
const post = await Post.findOrFail(payload.params.id);
await bouncer.with(PostPolicy).authorize("edit", post);

await post.merge(payload).save();
return response.redirect().toRoute("posts.show", { id: post.id });
```

```ts
// ❌ Wrong: manually recreating framework behavior
try {
  const payload = await request.validateUsing(updatePostValidator);
  const post = await Post.find(params.id);

  if (!post) {
    return response.notFound({ message: "Not found" });
  }

  if (!(await canEdit(auth.user, post))) {
    return response.forbidden({ message: "Forbidden" });
  }
} catch (error) {
  return response.badRequest({ message: "Invalid request" });
}
```

## Do not catch validation errors by default

`request.validateUsing(...)` throws a Vine validation exception. AdonisJS automatically handles it with content negotiation:

- Hypermedia: redirect back with flashed errors
- Inertia: redirect back with errors in Inertia state
- API/JSON: 422 JSON response

```ts
// ✅ Correct
const payload = await request.validateUsing(createPostValidator);
```

```ts
// ❌ Wrong by default
try {
  const payload = await request.validateUsing(createPostValidator);
} catch (error) {
  return response.badRequest({ message: "Invalid payload" });
}
```

Only catch validation errors if the endpoint intentionally needs non-standard behavior. Prefer customizing the global exception handler for application-wide response formats.

## Do not catch auth and authorization errors by default

AdonisJS auth and Bouncer exceptions are self-handled/content-negotiated.

- `E_UNAUTHORIZED_ACCESS` returns/redirects appropriately for unauthenticated requests.
- `E_AUTHORIZATION_FAILURE` returns a 403 or the custom `AuthorizationResponse` status/message.

```ts
// ✅ Correct
const user = auth.getUserOrFail();
await bouncer.with(PostPolicy).authorize("edit", post);
```

```ts
// ❌ Wrong by default
if (!auth.user) {
  return response.unauthorized({ message: "Authentication required" });
}

if (await bouncer.with(PostPolicy).denies("edit", post)) {
  return response.forbidden({ message: "Not allowed" });
}
```

If denial needs a specific status or message, put it in the policy/ability with `AuthorizationResponse`, not a controller branch.

## Use `findOrFail` / `firstOrFail` for expected not-found resources

Lucid's not-found exception maps to 404 behavior. Prefer fail-fast queries over manual null checks when missing resources should abort.

```ts
// ✅ Correct
const post = await Post.query().where("id", payload.params.id).firstOrFail();
```

```ts
// ❌ Wrong by default
const post = await Post.find(payload.params.id);
if (!post) {
  return response.notFound({ message: "Post not found" });
}
```

Use manual null checks only when the operation has meaningful alternate behavior instead of a 404.

## Global exception handler owns cross-cutting error shape

Use `app/exceptions/handler.ts` for application-wide formatting, status pages, logging/reporting policy, and error redaction.

`handle(error, ctx)` converts exceptions into responses.

`report(error, ctx)` logs or sends exceptions to monitoring and must never send HTTP responses.

```ts
export default class HttpExceptionHandler extends ExceptionHandler {
  async handle(error: unknown, ctx: HttpContext) {
    return super.handle(error, ctx);
  }

  async report(error: unknown, ctx: HttpContext) {
    return super.report(error, ctx);
  }
}
```

Do not duplicate global API error envelopes or status-page decisions in every controller.

## Use custom exceptions for domain-specific failures

Create a custom exception when a domain failure can happen from multiple places or needs a specific status/reporting behavior.

```bash
node ace make:exception PaymentFailed
```

```ts
import { Exception } from "@adonisjs/core/exceptions";
import type { HttpContext } from "@adonisjs/core/http";

export default class PaymentFailedException extends Exception {
  static status = 400;
  static code = "E_PAYMENT_FAILED";

  handle(error: this, { response }: HttpContext) {
    return response.status(error.constructor.status).send({
      error: {
        code: error.code,
        message: "Unable to process the payment. Please try again.",
      },
    });
  }

  report(error: this, { logger }: HttpContext) {
    logger.warn({ err: error }, "Payment failed");
  }
}
```

Then throw it from actions/services/controllers as needed.

```ts
throw new PaymentFailedException("Provider declined payment");
```

Use custom exceptions for domain-specific failures. Use the global exception handler for cross-cutting response formatting.

## Controller try/catch is for recovery, not formatting

A controller `try/catch` is acceptable only when the controller can recover or perform a user-flow-specific fallback.

Acceptable examples:

- catch a known domain exception to flash a friendly message and redirect back
- catch an optional external integration failure and continue with degraded behavior
- catch a non-HTTP background kickoff failure after the main transaction succeeded

Even then, catch the narrowest possible error type and rethrow unexpected errors.

```ts
try {
  await this.cancelSubscription.execute(payload);
  session.flash("success", "Subscription cancelled");
  return response.redirect().back();
} catch (error) {
  if (!(error instanceof CancellationNotAllowedException)) {
    throw error;
  }

  session.flash("error", error.message);
  return response.redirect().back();
}
```

Avoid broad catch-all blocks that swallow bugs.

```ts
// ❌ Wrong
try {
  await this.someAction.execute(payload);
} catch (error) {
  logger.error(error);
  return response.redirect().back();
}
```

## Logging/reporting rules

When you must log a caught error, log the error object structurally.

```ts
logger.error({ err: error }, "Failed to create invoice");
```

Do not stringify or drop the error object.

```ts
// ❌ Wrong
logger.error(`Failed: ${error}`);
logger.error(error.message);
```

Expected client/application-flow errors should usually not be reported as server errors. Configure `ignoreStatuses` and `ignoreCodes` in the exception handler for expected statuses/codes such as 400, 401, 403, 404, and 422.

```ts
protected ignoreStatuses = [400, 401, 403, 404, 422]
protected ignoreCodes = ['E_VALIDATION_ERROR', 'E_UNAUTHORIZED_ACCESS']
```

If you override `report`, respect `shouldReport(...)`.

## Production must not leak internals

Keep debug output disabled in production.

```ts
protected debug = !app.inProduction
```

Use status pages for HTML/Inertia user-facing apps when appropriate.

```ts
protected renderStatusPages = app.inProduction

protected statusPages = {
  '404': (_error, { inertia }) => inertia.render('errors/not_found'),
  '500..599': (_error, { inertia }) => inertia.render('errors/server_error'),
}
```

For JSON/API requests, the exception handler should return a consistent JSON shape and avoid exposing stack traces or internal details for 5xx errors.

## Actions should throw domain errors, not HTTP responses

Actions are not HTTP classes. They should throw domain/custom exceptions or return typed success results. Controllers/exception handlers decide HTTP presentation.

```ts
// ✅ Correct in an action
if (!invoice.isRefundable) {
  throw new InvoiceNotRefundableException();
}
```

```ts
// ❌ Wrong in an action
return response.badRequest({ message: "Invoice is not refundable" });
```

Do not pass `response`, `session`, or `toast` objects into actions for error handling.

## Services should preserve external error context without leaking it

External-system services may catch provider/SDK errors to normalize them into domain exceptions or provider-specific typed errors. Do not leak raw provider messages directly to public clients unless explicitly safe.

```ts
try {
  return await this.client.refunds.create(input);
} catch (error) {
  throw new ProviderRequestFailedException("Refund provider request failed", { cause: error });
}
```

The exception handler or domain exception controls what clients see.

## Inertia/hypermedia feedback

For form-driven UI flows, success/failure feedback belongs at the controller boundary because it is presentation-specific.

```ts
try {
  await this.updateProfile.execute(payload);
  session.flash("success", "Profile updated");
  return response.redirect().back();
} catch (error) {
  if (!(error instanceof ProfileUpdateRejectedException)) {
    throw error;
  }

  session.flash("error", error.message);
  return response.redirect().back();
}
```

Do not use flash/toast/session inside actions/services.

## API error responses

For APIs, prefer throwing exceptions and centralizing the error envelope in the exception handler. Do not return ad-hoc JSON error objects from controllers.

```ts
// ✅ Correct
throw new ResourceConflictException("Email already exists");
```

```ts
// ❌ Wrong
return response.status(409).json({ message: "Email already exists" });
```

Controller methods should primarily return success responses. Failure paths should be exceptions.

## Review checklist

Before finishing error-handling work, verify:

- [ ] validation/auth/authorization/not-found framework exceptions are not manually reimplemented
- [ ] broad controller `try/catch` blocks were removed or narrowed to real recovery paths
- [ ] unexpected errors are rethrown after any narrow catch handling
- [ ] domain failures are custom/domain exceptions, not ad-hoc response objects
- [ ] actions/services do not receive `response`, `session`, `toast`, or `HttpContext` for error presentation
- [ ] logging uses structured `{ err: error }`
- [ ] `report` does not send HTTP responses
- [ ] expected 4xx errors are ignored or filtered from error monitoring as appropriate
- [ ] production debug output is disabled
- [ ] API error shape is centralized in the exception handler
- [ ] UI flash/toast feedback remains at the controller/presentation boundary
