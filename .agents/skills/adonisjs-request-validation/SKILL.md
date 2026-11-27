---
name: adonisjs-request-validation
description: Use when creating or modifying AdonisJS controllers, routes, validators, form handling, API endpoints, route params, query strings, headers, cookies, file uploads, or any code that reads HTTP input. Enforces VineJS request validation as the trust boundary and forbids raw request input in controllers.
---

# AdonisJS Request Validation

AdonisJS applications must use VineJS validators as the HTTP trust boundary. Controllers should not treat request body, query strings, route params, headers, cookies, or files as trustworthy until they pass `request.validateUsing(...)`.

This follows the AdonisJS validation guide: validation happens at the controller level, `request.validateUsing(...)` validates the request and throws automatically on failure, and the returned payload can be trusted and passed to other layers.

## Prime rule

Every external input used by application code must enter through a VineJS validator.

This includes:

- request body
- form fields
- JSON payloads
- query strings
- route params
- headers used for behavior/auth/integration logic
- cookies used for behavior/auth/integration logic
- uploaded files

## Required pattern

Define validators in `app/validators` and call them from controllers with `request.validateUsing(...)`.

```ts
// app/validators/posts.ts
import vine from "@vinejs/vine";

export const createPostValidator = vine.create({
  title: vine.string().trim().minLength(3).maxLength(255),
  url: vine.string().url(),
  summary: vine.string().trim().minLength(80).maxLength(500),
});
```

```ts
// app/controllers/posts_controller.ts
import type { HttpContext } from "@adonisjs/core/http";
import { createPostValidator } from "#validators/posts";

export default class PostsController {
  async store({ request, response }: HttpContext) {
    const payload = await request.validateUsing(createPostValidator);

    // payload is now trusted and typed
    // pass it to an action/model layer

    return response.redirect().back();
  }
}
```

Use the project's existing Vine compiler style consistently. AdonisJS v7 docs show `vine.create(...)`; some projects may use `vine.compile(vine.object(...))`. Do not mix styles unnecessarily inside the same codebase.

## Validate params, query, headers, and cookies in the same validator

AdonisJS can validate multiple request sources by defining nested `params`, `headers`, and `cookies` objects. Query string fields are included in the request input payload and may be modeled as named fields or a nested object according to the endpoint contract.

```ts
import vine from "@vinejs/vine";

export const showUserValidator = vine.create({
  params: vine.object({
    id: vine.string().uuid(),
  }),
  filters: vine
    .object({
      page: vine.number().withoutDecimals().min(1).optional(),
      limit: vine.number().withoutDecimals().min(1).max(100).optional(),
    })
    .optional(),
  headers: vine
    .object({
      "x-request-id": vine.string().trim().optional(),
    })
    .optional(),
});
```

```ts
const payload = await request.validateUsing(showUserValidator);
const id = payload.params.id;
const page = payload.filters?.page ?? 1;
```

## Route params are input too

Do not read `params.id`, `ctx.params.id`, or `request.param('id')` directly in controllers when that value affects behavior, queries, authorization, or persistence.

```ts
// ✅ Correct
const payload = await request.validateUsing(showUserValidator);
const userId = payload.params.id;
```

```ts
// ❌ Wrong
const userId = params.id;
const userId = ctx.params.id;
const userId = String(params.id ?? "").trim();
```

## Raw request APIs are not a validation boundary

AdonisJS request helpers like `all`, `input`, `only`, `except`, `qs`, `param`, `headers`, and `cookie` expose parsed request data, but parsed data is not validated or type-safe. The AdonisJS request docs explicitly recommend the validation system for runtime safety and TypeScript type safety.

Avoid these in controllers for application input:

```ts
// ❌ Wrong
const body = request.all();
const payload = request.only(["name", "email"]);
const email = request.input("email");
const query = request.qs();
const id = request.param("id");
const token = request.header("authorization");
```

Use validators instead:

```ts
// ✅ Correct
const payload = await request.validateUsing(updateUserValidator);
```

Exception: it is acceptable to use low-level request APIs only for framework/infrastructure concerns where Vine is not the right abstraction, such as signature verification that must read raw payloads before parsing. Keep those cases isolated in middleware/services and document why validation cannot be first.

## File uploads

Prefer Vine file validation over `request.file(...)` options so files are validated with the rest of the request and benefit from consistent error handling.

```ts
import vine from "@vinejs/vine";

export const uploadAvatarValidator = vine.create({
  avatar: vine.file({
    size: "2mb",
    extnames: ["jpg", "png", "jpeg"],
  }),
});
```

```ts
const { avatar } = await request.validateUsing(uploadAvatarValidator);
```

## Do not catch validation exceptions by default

`request.validateUsing(...)` throws on validation failure. AdonisJS handles that exception through the global exception handler and content negotiation:

- Inertia/hypermedia requests redirect back with errors
- API requests receive a 422 response

Do not wrap validation in `try/catch` unless the endpoint needs behavior different from the framework default.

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

## Use validator metadata for request-specific validation

When validation needs context, use Vine metadata instead of reading context inside helpers or doing post-validation checks in controllers.

```ts
export const updateUserValidator = vine.withMetaData<{ userId: string }>().create({
  email: vine
    .string()
    .email()
    .unique({
      table: "users",
      filter: (db, _value, field) => {
        db.whereNot("id", field.meta.userId);
      },
    }),
});
```

```ts
const payload = await request.validateUsing(updateUserValidator, {
  meta: { userId: auth.user!.id },
});
```

## Where validation ends

Validators ensure input shape, type, format, and simple constraints. They should not contain domain workflows.

After validation:

1. authorize with middleware/Bouncer/policies
2. call an action for business behavior
3. return through the framework response/serialization layer

## Review checklist

Before finishing controller or route work, verify:

- [ ] every body field used by code comes from `request.validateUsing(...)`
- [ ] every route param used by code is modeled under `params` in a validator
- [ ] query string values are validated and typed before use
- [ ] behavior-affecting headers/cookies are validated before use
- [ ] uploaded files are validated with Vine when possible
- [ ] no controller uses `request.all()`, `request.only()`, `request.input()`, `request.qs()`, or direct `params.*` as application input
- [ ] validation failures are left to AdonisJS exception handling unless custom behavior is truly required
- [ ] validated payload is passed to actions/services/models instead of re-parsing raw request data later
