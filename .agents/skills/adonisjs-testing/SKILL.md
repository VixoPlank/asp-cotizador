---
name: adonisjs-testing
description: Use when creating or modifying tests in this AdonisJS/Japa codebase, including functional API tests, Inertia page tests, browser tests, database setup, authentication/session setup, response assertions, or type-level test checks. Enforces type-safe `client.visit()` route-name testing instead of method/path API calls.
---

# AdonisJS Testing Best Practices

This project uses Japa with AdonisJS, the Japa API client, Inertia/session/shield plugins, and Tuyau-generated route types.

## Prime rule: use `client.visit()`

Use `client.visit(routeName, params?)` for HTTP tests. Do **not** use method/path calls such as `client.get('/api/...')`, `client.post('/...')`, `client.patch('/...')`, or hand-built URLs.

`tests/bootstrap.ts` installs a route builder that maps the route name to the registered Adonis route URL and HTTP method. `tests/japa_api_client_routes.d.ts` augments `ApiClient.visit()` with the Tuyau registry, so route names, params, request body, query string, and response body are type-checked.

```ts
// ✅ Type-safe route name, params, query, body, and response
const response = await client
  .visit("api.v1.customers.update", { id: customerPublicId })
  .header("authorization", bearer(apiKey))
  .qs({ expand: ["subscriptions"] })
  .json({ name: "Updated Buyer" });

response.assertStatus(200);
strictEqual(response.body().data.name, "Updated Buyer");
```

```ts
// ❌ Avoid: path strings and HTTP methods bypass route-name/type safety
await client.patch(`/api/v1/customers/${customerPublicId}`).json({ name: "Updated Buyer" });
```

## Route type maintenance

- If a test cannot see a new route name or param shape, regenerate Tuyau types with `pnpm run tuyau:api`.
- Keep the bootstrap type import in place: `tests/bootstrap.ts` imports `./japa_api_client_routes.js` for route augmentation.
- Run `pnpm run typecheck` after adding routes/tests that depend on generated route types.

## Request construction

Prefer the API client helpers that preserve typing and project middleware behavior:

- Route params: `client.visit("route.name", { id })`
- Query string: `.qs({ page: 1, status: "active" })`
- JSON body: `.json({ ... })`
- Form body: `.form({ ... })`
- Headers: `.header("authorization", `Bearer ${token}`)`
- Redirect assertions: `.redirects(0)` when testing form flows or redirects explicitly
- Inertia pages: `.withInertia()` and assert the Inertia component/props
- CSRF/session form flows: `.withCsrfToken().withSession(previousResponse.session())`

## Database isolation

For functional tests that read or mutate the database, wrap each test in a transaction:

```ts
test.group("Billing workflow", (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction());

  test("creates an invoice", async ({ client }) => {
    // ...
  });
});
```

The global test bootstrap already runs migrations and seeds. Do not run migrations manually inside individual specs.

## Test shape and assertions

- Put HTTP/integration specs under `tests/functional/*.spec.ts`.
- Put pure/domain/type checks under `tests/unit/**/*.spec.ts`.
- Use focused fixtures from `#tests/*` for domain setup instead of duplicating large setup blocks.
- Assert behavior through public contracts: status codes, response fields, persisted state, emitted side effects, and Inertia component/props.
- For error responses, assert both the status and stable error code/type.
- Prefer `response.body()` on the returned payload; do not assume a top-level `data` wrapper unless the route truly returns one.
- Avoid broad `as any`; prefer concrete local response-envelope types when a negative response intentionally differs from the success transformer type.
- Do not spread transformer resources in tests; nested transformer resources should be asserted through their public shape.

## Type-level expectations

Use `expectTypeOf` when verifying the generated client/transformer contract. Keep these checks non-executing if the route does not need to be called at runtime.

```ts
test("infers response body types", ({ client, expectTypeOf }) => {
  const assertTypes = async () => {
    const response = await client.visit("api.v1.paymentIntents.cancel", { id: "pi_test" });
    const body = response.body();

    expectTypeOf(body).not.toBeAny();
    expectTypeOf(body.id).toBeString();
  };

  void assertTypes;
});
```

## Authentication and sessions

- Public API tests should exercise the real authentication boundary with `.header("authorization", bearer(apiKey))` unless the test is explicitly below that layer.
- Inertia/admin form tests should obtain a session through the real login flow, then reuse `response.session()`.
- Do not bypass authorization with ad-hoc controller calls in functional tests; verify middleware, guards, Bouncer, validation, and transformers together through HTTP.

## Checklist

Before finishing test changes:

- [ ] HTTP tests use `client.visit()` route names, not method/path calls
- [ ] route params/query/body compile against generated Tuyau types
- [ ] database-mutating groups use `wrapInGlobalTransaction()`
- [ ] Inertia/form tests preserve session, CSRF, and redirect behavior intentionally
- [ ] assertions cover status plus stable response contract/error code
- [ ] tests do not assume a top-level `data` wrapper
- [ ] no `as any` or broad untyped response assertions were introduced
- [ ] `pnpm run typecheck` passes when route/client types changed
