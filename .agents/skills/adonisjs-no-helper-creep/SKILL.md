---
name: adonisjs-no-helper-creep
description: Use when adding helpers, utilities, private methods, shared functions, abstractions, wrappers, normalizers, response builders, auth helpers, idempotency helpers, validation helpers, or refactoring duplicated logic in an AdonisJS app. Forces agents to use framework primitives before inventing helpers.
---

# AdonisJS No Helper Creep

AdonisJS is a batteries-included, type-safe framework. Do not rebuild framework guarantees with ad-hoc helpers. Helpers are allowed only when they are genuinely small, pure, typed utilities that do not hide HTTP, validation, authorization, domain, persistence, or serialization concerns.

This follows the AdonisJS design model: the framework already provides routing, middleware, validation, authentication, authorization, dependency injection, ORM, transformers, exceptions, and official helpers. Use those first.

## Prime rule

Before creating a helper, prove that no AdonisJS/project primitive is the correct home.

Use this mapping:

| Concern                                               | Correct home                             |
| ----------------------------------------------------- | ---------------------------------------- |
| HTTP input shape, parsing, normalization, constraints | Vine validator                           |
| route params/query/body/headers/cookies/files         | Vine validator                           |
| auth/session/API key setup                            | middleware/auth guard                    |
| permission/role/scope/ownership checks                | Bouncer ability or policy                |
| request context/current tenant/current organization   | middleware + HttpContext augmentation    |
| idempotency around HTTP requests                      | middleware + action/domain layer         |
| business workflow/state transition                    | action                                   |
| external SDK/API/storage/mail/provider                | service                                  |
| response shape/model serialization                    | transformer/serializer                   |
| reusable model query                                  | model scope/query object/action          |
| cross-cutting request behavior                        | middleware                               |
| error response policy                                 | exception/exception handler              |
| URL generation                                        | router/URL builder/Tuyau where available |
| formatting/simple pure calculation                    | helper may be acceptable                 |

## Helpers must not erase framework guarantees

Forbidden helper categories:

```ts
// ❌ validation helper instead of Vine
function parseCreateUserPayload(request: Request) {}

// ❌ auth helper instead of middleware/Bouncer
async function requireAdmin(ctx: HttpContext) {}

// ❌ response helper instead of transformer
function userToApiJson(user: User) {}

// ❌ idempotency helper hidden in controller
async function withIdempotency(ctx: HttpContext, callback: () => Promise<unknown>) {}

// ❌ business helper instead of action
async function createInvoiceAndPaymentIntent(input: Record<string, unknown>) {}

// ❌ type-erasing normalizer
function normalizeMetadata(value: unknown): Record<string, unknown> {}
```

Use framework homes instead:

```ts
const payload = await request.validateUsing(createUserValidator);
await bouncer.with(UserPolicy).authorize("create");
const user = await this.createUser.execute(payload);
return ctx.serialize(UserTransformer.transform(user));
```

## Decision test before adding a helper

Ask these questions in order:

1. Does this read or shape request input? Use Vine.
2. Does this decide who can do something? Use Bouncer or middleware.
3. Does this run for many routes/requests? Use middleware.
4. Does this change business state or coordinate multiple steps? Use an action.
5. Does this talk to an external system? Use a service.
6. Does this shape an HTTP response? Use a transformer/serializer.
7. Does this hide a database query pattern? Use a model scope, query object, or action.
8. Does this define application error behavior? Use exceptions/handler.
9. Is it just pure formatting/calculation with concrete types and no side effects? A helper may be acceptable.

If the answer is ambiguous, choose the framework primitive, not a helper.

## Acceptable helpers

A helper is acceptable when all are true:

- pure or nearly pure
- deterministic
- small
- strongly typed with concrete input/output types
- no `any`, no `unknown` return types, no type erasure
- no `HttpContext`, `Request`, `Response`, `auth`, `bouncer`, or model mutation
- no hidden database writes or external calls
- reusable across unrelated layers
- easier to test than duplicating the expression inline

Examples:

```ts
export function formatCurrencyMinor(amountMinor: number, currency: string): string {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).format(amountMinor / 100);
}
```

```ts
export function clampPaginationLimit(limit: number | undefined, max: number): number {
  return Math.min(Math.max(limit ?? max, 1), max);
}
```

Even for acceptable helpers, prefer existing AdonisJS helpers when they fit:

```ts
import string from "@adonisjs/core/helpers/string";

string.slug("Hello World");
string.truncate(title, 80);
string.prettyHrTime(duration);
```

## Private controller methods are helpers too

Private methods in controllers often hide misplaced responsibilities. Treat them with the same suspicion as exported helpers.

```ts
// ❌ Wrong
export default class OrdersController {
  private async auth(ctx: HttpContext, scope: string) {}
  private normalizeBody(body: Record<string, unknown>) {}
  private serializeOrder(order: Order) {}
}
```

Use middleware, validators, abilities/policies, actions, and transformers instead.

```ts
const payload = await request.validateUsing(createOrderValidator);
await bouncer.authorize(createOrder);
const order = await this.createOrder.execute(payload);
return ctx.serialize(OrderTransformer.transform(order));
```

A private controller method is acceptable only for tiny local code organization that does not cross a framework boundary. If it becomes reused or important, promote it to the right primitive.

## Do not create generic wrappers around framework APIs

Generic wrappers usually reduce type safety and hide useful AdonisJS behavior.

Avoid wrappers like:

```ts
// ❌ Wrong
async function validate<T>(request: Request, validator: Validator<T>): Promise<T> {}
function json(data: unknown) {}
function routeParam(ctx: HttpContext, name: string): string {}
function authorize(ctx: HttpContext, rule: string) {}
```

Use the framework directly:

```ts
const payload = await request.validateUsing(createPostValidator);
await bouncer.with(PostPolicy).authorize("edit", post);
return ctx.serialize(PostTransformer.transform(post));
```

AdonisJS APIs carry framework semantics: content negotiation, exception handling, generated types, middleware flow, Bouncer events, and transformer type inference. Wrapping them casually loses those guarantees.

## No `unknown`/`any` normalizer pipelines

Helpers that accept `unknown` and return broad records are usually a sign that validation or model typing is missing.

```ts
// ❌ Wrong
function toJsonObject(value: unknown): Record<string, unknown> {
  // ...
}
```

Prefer:

- Vine validators for input
- concrete JSON column types at the model layer
- transformer variants for output
- domain-specific value objects/types when needed

```ts
const payload = await request.validateUsing(createSettingsValidator);
settings.configuration = payload.configuration;
```

If external data truly starts as unknown, validate it immediately at the boundary, then pass around concrete types.

## Idempotency is not a controller helper

Idempotency affects request lifecycle, persistence, and domain consistency. Do not hide it in local helper callbacks.

Use:

- middleware to identify and reserve idempotency keys for HTTP requests
- actions to make domain operations idempotent at the persistence/state-transition level
- database constraints where appropriate

```ts
// ❌ Wrong
return this.withIdempotency(ctx, async () => {
  return this.createPayment.execute(payload);
});
```

```ts
// ✅ Better shape
router.post("/payments", [controllers.Payments, "store"]).use(middleware.idempotency());

const payment = await this.createPayment.execute({
  ...payload,
  idempotencyKey: ctx.idempotency.key,
});
```

## Response shape helpers are forbidden

For HTTP responses, use transformers. Transformers explicitly control serialization, avoid accidental sensitive-field leaks, generate TypeScript types, and support variants.

```ts
// ❌ Wrong
function paymentToPublicApi(payment: Payment) {
  return {
    id: payment.publicId,
    amount: payment.amountMinor,
  };
}
```

```ts
// ✅ Correct
return ctx.serialize(PaymentTransformer.transform(payment).useVariant("toPublicApi"));
```

If a response needs a new shape, add a transformer variant instead of adding a helper.

## Authorization helpers are forbidden

Do not create helpers like `isAdmin`, `canManageX`, `requireScope`, or `ownsResource` outside Bouncer/middleware unless they are used only inside an ability/policy implementation.

```ts
// ❌ Wrong in controller/service code
if (!isAdmin(auth.user)) return response.forbidden();
```

```ts
// ✅ Correct
await bouncer.authorize(manageUsers);
```

Low-level predicate helpers may exist only as implementation details inside authorization files when they are pure and do not replace public Bouncer checks.

## Validation helpers are forbidden

Do not parse and validate payloads manually.

```ts
// ❌ Wrong
const amount = parseAmount(request.input("amount"));
```

```ts
// ✅ Correct
const payload = await request.validateUsing(createPaymentValidator);
```

Small reusable Vine rule builders are acceptable because they extend the validation layer rather than bypass it.

```ts
export const amountMinorRule = () => vine.number().withoutDecimals().min(1);
```

## Service wrappers must wrap systems, not workflows

A service is not a junk drawer for helpers. Services should wrap external systems or infrastructure capabilities.

Good services:

- Stripe/MercadoPago provider service
- S3/Drive storage service
- mail delivery service
- cache integration service

Bad services:

```ts
// ❌ Service as helper junk drawer
class BillingHelperService {
  normalizeInvoicePayload() {}
  checkCanRefund() {}
  buildRefundResponse() {}
  createRefundAndLedgerEntries() {}
}
```

Business workflows belong in actions. Authorization belongs in Bouncer. Serialization belongs in transformers. Validation belongs in Vine.

## Reuse should not come before correctness

Do not extract a helper just because two lines look similar. First determine whether the duplicated code is a repeated framework boundary.

- repeated validation shape → reusable Vine schema/rule
- repeated authorization rule → ability/policy method
- repeated action workflow → action
- repeated query constraint → query scope/action
- repeated response fields → transformer variant
- repeated pure formula → helper

Duplication at framework boundaries is often a sign of a missing first-class primitive, not a helper.

## Review checklist

Before accepting a helper/private method/utility:

- [ ] it does not read raw HTTP request data
- [ ] it does not validate input outside Vine
- [ ] it does not authorize outside Bouncer/middleware
- [ ] it does not shape HTTP/model responses outside transformers/serializers
- [ ] it does not perform business workflows that belong in actions
- [ ] it does not wrap external systems that belong in services
- [ ] it does not hide idempotency or request lifecycle behavior
- [ ] it does not use `any`, return `unknown`, or erase concrete types
- [ ] it does not depend on `HttpContext` unless it is middleware/framework extension code
- [ ] existing AdonisJS helpers or project primitives do not already solve the problem
- [ ] the helper is pure, deterministic, small, and independently testable
