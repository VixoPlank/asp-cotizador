---
name: adonisjs-controller-architecture
description: Use when creating or modifying AdonisJS controllers, route handlers, resource routes, route groups, middleware placement, dependency injection in controllers, or refactoring large controllers. Enforces thin resource-driven controllers that validate, authorize, delegate business logic, and return responses without Express-style blobs or private helper creep.
---

# AdonisJS Controller Architecture

Controllers organize HTTP route handlers into classes. They are the boundary between the HTTP layer and the application/domain layer. Keep them small, resource-oriented, and framework-native.

This follows the AdonisJS controllers/routing/middleware guides: use controllers instead of route-file blobs, prefer resource-driven controller conventions, use middleware for cross-cutting request concerns, use dependency injection for actions/services, and use `router.resource()` / `apiOnly()` where appropriate.

## Prime rule

A controller action should do only HTTP orchestration:

1. validate input with Vine
2. authorize with middleware/Bouncer/policies
3. load the minimal resource needed for authorization or response
4. call an action/query/service for business work
5. return a redirect, render, or serialized response

If a controller method is doing more than this, move the behavior to an action, policy, middleware, model query, transformer, or service.

## Controllers are not Express route blobs

Do not treat AdonisJS controllers as arbitrary Express handlers with hand-rolled parsing, auth, helpers, and response shaping.

```ts
// ❌ Wrong: controller owns everything
async store({ request, auth, response }: HttpContext) {
  const body = request.all()

  if (!auth.user || auth.user.role !== 'admin') {
    return response.forbidden()
  }

  const normalized = this.normalizePayload(body)
  const invoice = await Invoice.create(normalized)
  await Payment.create({ invoiceId: invoice.id })
  await this.sendWebhook(invoice)

  return response.json({ id: invoice.id, status: invoice.status })
}
```

```ts
// ✅ Correct: controller orchestrates framework boundaries
async store({ request, bouncer, response }: HttpContext) {
  const payload = await request.validateUsing(createInvoiceValidator)
  await bouncer.authorize(createInvoice)

  const invoice = await this.createInvoice.execute(payload)

  return response.redirect().toRoute('invoices.show', { id: invoice.id })
}
```

## Use resource-driven controllers

Prefer one controller per resource or workflow. Use conventional action names when they match the operation.

Resourceful actions:

- `index` — list resources
- `create` — render create form; not used for API-only resources
- `store` — create resource
- `show` — show one resource
- `edit` — render edit form; not used for API-only resources
- `update` — update resource
- `destroy` — delete resource

Generate resource controllers when appropriate:

```bash
node ace make:controller posts --resource
```

Use resource routes when they fit:

```ts
router.resource("posts", controllers.Posts);
router.resource("posts", controllers.Posts).apiOnly();
router.resource("posts.comments", controllers.Comments);
```

Filter resource routes for narrower resources:

```ts
router.resource("posts", controllers.Posts).only(["index", "show"]);
router.resource("posts", controllers.Posts).except(["create", "edit"]);
```

## Prefer multiple focused controllers over mega-controllers

AdonisJS tutorials explicitly recommend separate controllers per resource. If a controller grows many unrelated public methods, split it.

Good splits:

```text
posts_controller.ts
comments_controller.ts
post_likes_controller.ts
post_publications_controller.ts
```

Avoid:

```text
posts_controller.ts
  index
  show
  store
  update
  destroy
  storeComment
  deleteComment
  like
  unlike
  publish
  unpublish
  exportCsv
  uploadCover
  deleteCover
```

When an operation is a command on a resource, either:

- keep it as a small method if it is truly one-off and thin, or
- create a focused controller when commands accumulate or have distinct rules.

Examples:

```text
subscription_cancellations_controller.ts
invoice_finalizations_controller.ts
post_publications_controller.ts
```

## Use routes and middleware for cross-cutting concerns

Middleware exists to keep controllers free of repetitive request concerns. Use middleware for:

- authentication
- request context setup
- tenant/current organization resolution
- API key/client resolution
- idempotency setup
- rate limiting
- feature flags
- request logging
- shared Inertia data

```ts
router
  .resource("posts", controllers.Posts)
  .use(["create", "store", "update", "destroy"], middleware.auth());
```

Do not repeat the same setup in every controller method.

```ts
// ❌ Wrong: repeated auth/context setup inside controller methods
const apiKey = await this.resolveApiKey(ctx);
const tenant = await this.resolveTenant(apiKey);
```

```ts
// ✅ Correct: middleware attaches context once
router
  .group(() => {
    router.resource("orders", controllers.Orders).apiOnly();
  })
  .use([middleware.apiAuth(), middleware.tenantContext()]);
```

## Use dependency injection for collaborators

Controllers are instantiated per request using the IoC container. Inject actions/services instead of constructing them manually.

```ts
import { inject } from "@adonisjs/core";

@inject()
export default class PostsController {
  constructor(protected createPost: CreatePostAction) {}

  async store({ request, response }: HttpContext) {
    const payload = await request.validateUsing(createPostValidator);
    const post = await this.createPost.execute(payload);

    return response.redirect().toRoute("posts.show", { id: post.id });
  }
}
```

Use method injection only when a dependency is needed by one action and the project style allows it. Constructor injection is usually clearer for controller-level collaborators.

## No private controller helper creep

Private controller methods are often a smell. Before adding one, ask whether the logic belongs in an Adonis/project primitive.

Move to:

- Vine validator: input parsing/normalization/constraints
- middleware: auth/context/idempotency/rate limiting/shared setup
- Bouncer policy/ability: permissions
- action: business workflow/state transitions
- service: external system wrapper
- transformer: response shape/UI permission flags
- model/query scope: persistence query reuse

Avoid helpers like:

```ts
// ❌ Wrong
private normalizeBody(body: Record<string, unknown>) {}
private requireAdmin(ctx: HttpContext) {}
private serializeInvoice(invoice: Invoice) {}
private withIdempotency(ctx: HttpContext, fn: () => Promise<unknown>) {}
```

Prefer framework-native homes:

```ts
const payload = await request.validateUsing(createInvoiceValidator);
await bouncer.with(InvoicePolicy).authorize("create");
const invoice = await this.createInvoice.execute(payload);
return ctx.serialize(InvoiceTransformer.transform(invoice));
```

A private controller method is acceptable only for tiny local presentation helpers that do not parse input, authorize, perform business logic, query broadly, mutate state, or shape public API contracts.

## Validate before using request data

Controller actions must not use raw request APIs as application input. Use Vine validators for body, params, query, headers, cookies, and files. See `adonisjs-request-validation`.

```ts
// ✅ Correct
const payload = await request.validateUsing(updatePostValidator);
const post = await Post.findOrFail(payload.params.id);
```

```ts
// ❌ Wrong
const post = await Post.findOrFail(params.id);
const body = request.all();
```

Note: AdonisJS docs sometimes use `request.all()` in simplified controller examples. In production code and this skill set, those examples must be upgraded to `request.validateUsing(...)`.

## Authorize before mutating or exposing protected resources

Use route middleware for authentication and Bouncer for authorization. See `adonisjs-authorization-bouncer`.

```ts
const payload = await request.validateUsing(updatePostValidator);
const post = await Post.findOrFail(payload.params.id);

await bouncer.with(PostPolicy).authorize("edit", post);

await post.merge(payload).save();
```

## Business workflows belong in actions

If an operation touches multiple models, applies domain rules, calls external systems, emits events, dispatches jobs, handles idempotency, or changes lifecycle state, it belongs in an action.

```ts
// ✅ Controller
const payload = await request.validateUsing(startSubscriptionValidator);
await bouncer.with(SubscriptionPolicy).authorize("create");
const subscription = await this.startSubscription.execute(payload);
return ctx.serialize(SubscriptionTransformer.transform(subscription));
```

```ts
// ❌ Controller should not orchestrate all domain steps
const customer = await Customer.create(...)
const invoice = await Invoice.create(...)
const paymentIntent = await PaymentIntent.create(...)
await provider.createCheckout(...)
await outbox.emit(...)
```

## Response shapes belong in transformers/serializers

Controllers should not manually construct response contracts for models/resources. Use transformers and variants.

```ts
// ✅ Correct
return ctx.serialize(PostTransformer.transform(post).useVariant("toDetailed"));
```

```ts
// ❌ Wrong
return {
  id: post.id,
  title: post.title,
  author_name: post.user.name,
  can_edit: post.userId === auth.user?.id,
};
```

## Keep routes clean

Use controller references, named middleware, route groups, and resource routes. Avoid inline route handlers for application behavior except tiny health checks or one-off static responses.

```ts
// ✅ Correct
router.get("/posts/:id", [controllers.Posts, "show"]);
```

```ts
// ❌ Wrong for application behavior
router.post("/posts", async ({ request }) => {
  const body = request.all();
  return Post.create(body);
});
```

## Controller action size heuristic

A controller action should usually fit on one screen. If it grows beyond roughly 20-40 lines, inspect for misplaced responsibilities.

Common extraction signals:

- multiple branches for domain cases → action/domain service
- repeated request parsing → validator
- repeated auth/role checks → middleware/Bouncer
- multiple model writes → action
- manual serialization → transformer
- repeated query scoping → model query scope/action/query object
- repeated try/catch around framework exceptions → exception handler or action-level domain errors

## Review checklist

Before finishing controller work, verify:

- [ ] route handler lives in a controller, not a large inline route callback
- [ ] controller name and methods follow resource/workflow conventions
- [ ] large controllers were split into focused resource/workflow controllers
- [ ] resource routes use `router.resource()` / `.apiOnly()` when appropriate
- [ ] authentication/context/idempotency/rate limits are middleware, not repeated controller code
- [ ] all HTTP input comes from Vine validators
- [ ] authorization uses Bouncer policies/abilities
- [ ] business workflows are delegated to actions
- [ ] external systems are accessed through services, usually from actions
- [ ] response/model shapes are transformers/serializers, not manual controller objects
- [ ] no new private controller helper hides validation, authorization, business logic, idempotency, or serialization
- [ ] dependencies are injected, not manually constructed
