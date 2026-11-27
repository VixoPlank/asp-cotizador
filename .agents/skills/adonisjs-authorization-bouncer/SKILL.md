---
name: adonisjs-authorization-bouncer
description: Use when creating or modifying AdonisJS authorization, permissions, roles, policies, abilities, auth checks, resource access checks, ownership checks, API scope checks, tenant isolation checks, UI permission flags, or controller code that decides whether a user/client may perform an action. Enforces Bouncer, policies, abilities, and middleware instead of ad-hoc permission logic.
---

# AdonisJS Authorization with Bouncer

Authorization answers "what can this authenticated actor do?" Do not scatter permission checks through controllers, actions, services, or frontend code. Use AdonisJS Bouncer abilities and policies as the centralized, reusable, testable authorization layer.

This follows the AdonisJS authorization guide: Bouncer extracts authorization checks into abilities and policies, exposes `ctx.bouncer` during HTTP requests, and `authorize(...)` throws an authorization exception that AdonisJS handles with content negotiation.

## Prime rule

Every permission decision must go through middleware and/or Bouncer.

Use:

- authentication middleware to prove identity
- request/context middleware for actor/context setup
- Bouncer abilities for simple or cross-resource checks
- Bouncer policies for resource/model-specific checks
- transformers or Inertia shared props to expose pre-computed permission flags to the frontend

Do not use ad-hoc controller checks as the source of truth.

## Authentication is not authorization

AdonisJS auth answers "who are you?". Bouncer answers "what can you do?".

```ts
// ✅ Correct layering
router.put("/posts/:id", [controllers.Posts, "update"]).use(middleware.auth());

// Controller still authorizes the specific action/resource
await bouncer.with(PostPolicy).authorize("edit", post);
```

```ts
// ❌ Wrong: authenticated does not mean authorized
if (!auth.user) {
  return response.unauthorized();
}
await post.merge(payload).save();
```

Protect routes with auth middleware, then authorize actions with Bouncer.

## Use policies for resource-specific authorization

Use a policy when the permission is about a resource/model: view, create, update, delete, approve, cancel, refund, invite, download, etc.

```ts
// app/policies/post_policy.ts
import type User from "#models/user";
import type Post from "#models/post";
import { BasePolicy } from "@adonisjs/bouncer";

export default class PostPolicy extends BasePolicy {
  edit(user: User, post: Post) {
    return user.id === post.userId;
  }

  delete(user: User, post: Post) {
    return user.id === post.userId;
  }
}
```

Even if two actions currently have the same logic, keep separate policy methods. AdonisJS docs recommend separate methods because requirements evolve independently.

```ts
// ✅ Correct
edit(user: User, post: Post) {
  return user.id === post.userId
}

delete(user: User, post: Post) {
  return user.id === post.userId
}
```

```ts
// ❌ Wrong: one generic method for unrelated actions
manage(user: User, post: Post) {
  return user.id === post.userId
}
```

## Use abilities for simple or cross-resource checks

Use abilities for lightweight checks that are not naturally owned by a single model policy.

```ts
// app/abilities/main.ts
import type User from "#models/user";
import { Bouncer } from "@adonisjs/bouncer";

export const sendSystemEmail = Bouncer.ability((user: User) => {
  return user.role === "admin";
});
```

Abilities may accept additional resources after the user.

```ts
export const editPost = Bouncer.ability((user: User, post: Post) => {
  return user.id === post.userId;
});
```

Prefer a policy once multiple actions exist for a resource.

## Prefer `authorize` for enforcement

Use `authorize(...)` when authorization failure should abort the request. It throws `AuthorizationException`, and AdonisJS converts it into the appropriate response.

```ts
// ✅ Correct
await bouncer.with(PostPolicy).authorize("edit", post);
```

```ts
// ✅ Correct for ability
await bouncer.authorize(sendSystemEmail);
```

Use `allows(...)`/`denies(...)` only when you need a boolean for branching or UI flags.

```ts
const canEdit = await bouncer.with(PostPolicy).allows("edit", post);
```

Avoid manually crafting forbidden responses when `authorize(...)` is enough.

```ts
// ❌ Wrong by default
if (await bouncer.with(PostPolicy).denies("edit", post)) {
  return response.forbidden("Cannot edit post");
}
```

## No raw role checks outside authorization definitions

Role/capability checks belong inside abilities, policies, or dedicated auth middleware.

```ts
// ✅ Correct inside a policy/ability
return user.role === "admin";
```

```ts
// ❌ Wrong in controllers/actions/services
if (auth.user?.role !== "admin") {
  return response.forbidden();
}
```

If you see repeated role checks, create an ability, policy method, or middleware.

## Do not create private controller authorization helpers

Controller-private helpers hide authorization instead of centralizing it.

```ts
// ❌ Wrong
export default class PostsController {
  private async canEdit(ctx: HttpContext, post: Post) {
    return ctx.auth.user?.id === post.userId || ctx.auth.user?.role === "admin";
  }
}
```

Use Bouncer instead.

```ts
// ✅ Correct
await bouncer.with(PostPolicy).authorize("edit", post);
```

## Authorize every sensitive action, not just the form page

If a controller has both `edit` and `update`, or `create` and `store`, authorize the action that performs the mutation. UI/form authorization is not enough because clients can call mutating routes directly.

```ts
async edit({ bouncer, request, inertia }: HttpContext) {
  const payload = await request.validateUsing(editPostValidator)
  const post = await Post.findOrFail(payload.params.id)
  await bouncer.with(PostPolicy).authorize('edit', post)

  return inertia.render('posts/edit', { post: PostTransformer.transform(post) })
}

async update({ bouncer, request, response }: HttpContext) {
  const payload = await request.validateUsing(updatePostValidator)
  const post = await Post.findOrFail(payload.params.id)
  await bouncer.with(PostPolicy).authorize('edit', post)

  await post.merge(payload).save()
  return response.redirect().toRoute('posts.show', { id: post.id })
}
```

## Guest access must be explicit

By default, Bouncer denies guests. If guests are intentionally allowed, declare that in the ability/policy.

```ts
import { Bouncer } from "@adonisjs/bouncer";

export const viewPost = Bouncer.ability({ allowGuest: true }, (user: User | null, post: Post) => {
  if (post.isPublished) return true;
  if (!user) return false;
  return user.id === post.userId;
});
```

```ts
import { BasePolicy, allowGuest } from "@adonisjs/bouncer";

export default class PostPolicy extends BasePolicy {
  @allowGuest()
  view(user: User | null, post: Post) {
    if (post.isPublished) return true;
    if (!user) return false;
    return user.id === post.userId;
  }
}
```

Do not let public routes accidentally skip authorization because no authenticated user exists.

## Custom denial responses belong in policies/abilities

If unauthorized users should receive a 404 or custom message, return `AuthorizationResponse` from the ability/policy instead of hand-writing response logic in the controller.

```ts
import { AuthorizationResponse, BasePolicy } from "@adonisjs/bouncer";

export default class PostPolicy extends BasePolicy {
  edit(user: User, post: Post) {
    if (user.id === post.userId) {
      return AuthorizationResponse.allow();
    }

    return AuthorizationResponse.deny("Post not found", 404);
  }
}
```

## Frontend cannot import backend authorization

Bouncer policies and abilities run on the server. React/Inertia/API clients must not reimplement authorization logic. Compute permission flags server-side and serialize them.

For row-level permissions, use transformers:

```ts
import { inject } from "@adonisjs/core";
import { HttpContext } from "@adonisjs/core/http";
import { BaseTransformer } from "@adonisjs/core/transformers";
import PostPolicy from "#policies/post_policy";

export default class PostTransformer extends BaseTransformer<Post> {
  @inject()
  async toObject({ bouncer }: HttpContext) {
    const policy = bouncer.with(PostPolicy);

    return {
      id: this.resource.id,
      title: this.resource.title,
      permissions: {
        edit: await policy.allows("edit", this.resource),
        delete: await policy.allows("delete", this.resource),
      },
    };
  }
}
```

For application-level permissions, compute them once in Inertia shared data or an equivalent server response layer.

## Actions and services may use Bouncer only when they are authorization-aware entry points

Controllers should usually authorize before calling actions. If an action is reused by HTTP, jobs, CLI commands, or internal processes, decide explicitly whether the action requires an already-authorized caller or accepts an authorizer/context and performs its own Bouncer check.

Do not bury accidental permission checks in generic services.

## API/client scope checks are authorization

API key scopes, token capabilities, tenant roles, and integration permissions are authorization decisions. Do not repeat them as private helpers in every controller.

Use one of:

- auth middleware to authenticate the client/key/token
- middleware to attach the actor/client/context to `HttpContext`
- Bouncer abilities for capability/scope checks
- policies for resource access checks under that actor/context

## Testing authorization

Authorization logic should be testable independently.

- Unit test policies/abilities directly for rule combinations.
- Functional test protected HTTP routes for 401/403 behavior and successful authorized behavior.

## Review checklist

Before finishing authorization-sensitive work, verify:

- [ ] route uses authentication middleware when identity is required
- [ ] every sensitive controller action calls `bouncer.authorize(...)` or `bouncer.with(Policy).authorize(...)`
- [ ] resource-specific rules live in policies
- [ ] simple/cross-resource rules live in abilities
- [ ] no controller contains raw role/ownership/scope checks as the source of truth
- [ ] no private controller authorization helper was added
- [ ] mutating routes authorize even if the form/render route also authorizes
- [ ] guest access is explicit with `allowGuest`/`@allowGuest`
- [ ] frontend receives pre-computed permission flags instead of duplicating backend rules
- [ ] custom denial status/message lives in an `AuthorizationResponse` when needed
- [ ] policies/abilities are covered by unit or functional tests when changed
