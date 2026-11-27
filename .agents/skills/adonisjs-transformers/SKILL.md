---
name: adonisjs-transformers
description: Use when creating or modifying AdonisJS transformers, API/Inertia response shapes, serialization, frontend Data types, transformer variants, relationship serialization, pagination metadata, permission flags in responses, or replacing manual response mapping/helpers. Enforces transformers as the output contract for JSON/Inertia data.
---

# AdonisJS Transformers

Transformers define output contracts. They convert backend data structures such as Lucid models, DateTime values, BigInt values, and custom classes into explicit JSON-safe shapes for HTTP clients.

Use transformers for every structured JSON/Inertia response. Do not manually build model response objects in controllers or helpers.

This follows the AdonisJS transformers guide: transformers explicitly control serialized fields, prevent sensitive data leaks, support variants and relationships, serialize pagination metadata, and generate frontend TypeScript types under the `Data` namespace.

## Prime rule

Response shape belongs in a transformer, not in controllers, actions, services, or helpers.

```ts
// ✅ Correct
return serialize(PostTransformer.transform(post).useVariant("forDetailedView"));
```

```ts
// ❌ Wrong
return {
  id: post.id,
  title: post.title,
  authorName: post.author.name,
  canEdit: post.userId === auth.user?.id,
};
```

If an endpoint needs a new shape, add a transformer variant. If the response is a composed command/result envelope, prefer a dedicated transformer and nest other transformer resources inside it.

## Transformers are output contracts, not input DTOs

AdonisJS docs are explicit: transformers are not DTOs for request validation.

- input contracts: Vine validators
- output contracts: transformers

```ts
// ✅ Correct
const payload = await request.validateUsing(createPostValidator);
return serialize(PostTransformer.transform(post));
```

```ts
// ❌ Wrong
const payload = PostTransformer.transform(request.all());
```

Do not use transformers to validate, normalize, or parse incoming request data.

## Create one transformer per returned resource/model

Each entity/resource returned over HTTP should have a transformer.

```bash
node ace make:transformer post
```

```ts
import { BaseTransformer } from "@adonisjs/core/transformers";
import type Post from "#models/post";

export default class PostTransformer extends BaseTransformer<Post> {
  toObject() {
    return this.pick(this.resource, ["id", "title", "createdAt", "updatedAt"]);
  }
}
```

Only expose fields intentionally. Never return entire model instances as public response data.

```ts
// ❌ Wrong
return post;
return response.json(post);
```

```ts
// ✅ Correct
return serialize(PostTransformer.transform(post));
```

## Use `transform()` for both items and collections

`Transformer.transform(...)` handles one resource or an array/collection. Do not manually map collections.

```ts
// ✅ Correct
PostTransformer.transform(post);
PostTransformer.transform(posts);
```

```ts
// ❌ Wrong
posts.map((post) => PostTransformer.transform(post));
posts.map((post) => ({ id: post.id, title: post.title }));
```

AdonisJS serializes a single resource as an item and a collection as a collection resource; do not assume or build a top-level `data` wrapper unless the project serializer explicitly does so.

## Serialize through Adonis response/Inertia mechanisms

For JSON/API controllers, wrap transformer resources in the context serialization helper used by the project.

```ts
async show({ serialize, request }: HttpContext) {
  const payload = await request.validateUsing(showPostValidator)
  const post = await Post.findOrFail(payload.params.id)

  return serialize(PostTransformer.transform(post))
}
```

Some projects expose `ctx.serialize(...)` or a custom wrapper. Use the project-standard serializer, but do not bypass transformers.

For Inertia, pass transformer resources directly to `inertia.render()`.

```ts
return inertia.render("posts/show", {
  post: PostTransformer.transform(post).useVariant("forDetailedView"),
});
```

The Inertia adapter serializes transformer resources automatically.

## Use variants for different response contexts

A single resource often needs different output shapes in different contexts. Define variants as methods on the transformer and select them with `.useVariant(...)`.

```ts
export default class PostTransformer extends BaseTransformer<Post> {
  toObject() {
    return this.pick(this.resource, ["id", "title", "createdAt"]);
  }

  forDetailedView() {
    return {
      ...this.toObject(),
      content: this.resource.content,
    };
  }
}
```

```ts
return serialize(PostTransformer.transform(post).useVariant("forDetailedView"));
```

Never call variant methods directly on transformed resources.

```ts
// ❌ Wrong
PostTransformer.transform(post).forDetailedView();
PostTransformer.transform(posts).map((post) => post.forDetailedView());
```

Use `.useVariant(...)` for items, collections, and paginated data.

Never spread a transformer resource into a plain object.

```ts
PostTransformer.transform(post).useVariant("forDetailedView");
PostTransformer.transform(posts).useVariant("forDetailedView");
PostTransformer.paginate(rows, metadata).useVariant("forDetailedView");
```

## Do not add ad-hoc data in controllers

If a response needs extra fields, add a transformer variant. If the response is a composed command/result envelope, use a dedicated transformer and nest other transformer resources instead of spreading them.
This keeps generated frontend types accurate.

```ts
// ❌ Wrong
return inertia.render("posts/show", {
  post: {
    ...PostTransformer.transform(post),
    canEdit: await bouncer.with(PostPolicy).allows("edit", post),
  },
});
```

```ts
// ✅ Correct
return inertia.render("posts/show", {
  post: PostTransformer.transform(post).useVariant("forDetailedView"),
});
```

```ts
// ✅ Correct: composition via nested transformer resources
return serialize(
  SubscriptionCancellationTransformer.transform({
    subscription,
    cancellation,
  }).useVariant("toPublicApi"),
);
```

```ts
@inject()
async forDetailedView({ bouncer }: HttpContext) {
  return {
    ...this.toObject(),
    can: {
      edit: await bouncer.with(PostPolicy).allows('edit', this.resource),
    },
  }
}
```

## Relationship serialization

Compose related resources with their own transformers.

```ts
export default class PostTransformer extends BaseTransformer<Post> {
  toObject() {
    return {
      ...this.pick(this.resource, ["id", "title", "createdAt"]),
      author: UserTransformer.transform(this.resource.author),
    };
  }
}
```

Transformers do not query the database. Eager-load relationships before serializing them.

```ts
const post = await Post.query().where("id", payload.params.id).preload("author").firstOrFail();
```

For optional/conditional relationships, use `whenLoaded(...)`.

```ts
author: UserTransformer.transform(this.whenLoaded(this.resource.author));
comments: CommentTransformer.transform(this.whenLoaded(this.resource.comments));
```

Use `.depth(...)` intentionally for nested relationships. Do not rely on accidental deep serialization.

```ts
comments: CommentTransformer.transform(this.whenLoaded(this.resource.comments))?.depth(2);
```

## Accessing relation properties vs transforming relations

Use `whenLoaded(...)` when passing a relation into another transformer. If you need to read a loaded relation's scalar property inside a variant, use the model relation property directly and ensure the controller/action preloaded it.

```ts
// ✅ Transforming a relation
comments: CommentTransformer.transform(this.whenLoaded(this.resource.comments));
```

```ts
// ✅ Reading relation data for computed output
forDetailedView() {
  const author = this.resource.author

  return {
    ...this.toObject(),
    authorName: author?.fullName ?? null,
  }
}
```

Do not use `whenLoaded(...)` as a general-purpose object accessor for relation internals.

## Composition rules

- Do not spread transformer resources into plain objects.
- Prefer dedicated transformers for command/result envelopes.
- Nest transformer resources instead of extracting their internals in controllers.

## Pagination

For Lucid paginators, pass rows and metadata into `Transformer.paginate(...)`.

```ts
const posts = await Post.query().paginate(page, perPage);

return serialize(PostTransformer.paginate(posts.all(), posts.getMeta()));
```

Do not pass the paginator object itself to `transform()`.

```ts
// ❌ Wrong
PostTransformer.transform(posts);
```

The serialized pagination shape is:

```ts
type PaginatedProp<T> = {
  data: T[];
  metadata: {
    total: number;
    perPage: number;
    currentPage: number;
    lastPage: number;
    firstPage: number;
    firstPageUrl: string | null;
    lastPageUrl: string | null;
    nextPageUrl: string | null;
    previousPageUrl: string | null;
  };
};
```

Use `metadata`, not `meta`, for Adonis transformer pagination output.

## Frontend types come from transformers

AdonisJS generates transformer types in `.adonisjs/client/data.d.ts` under the `Data` namespace.

```ts
import { Data } from "~/generated/data";

type Props = {
  post: Data.Post;
};

type DetailedPost = Data.Post.Variants["forDetailedView"];
```

Do not duplicate response types manually in frontend code when generated `Data` types exist.

Do not import backend models, services, or transformers into frontend code. AdonisJS keeps frontend and backend separate; frontend receives plain JSON and generated types.

## Permission flags belong in transformers or shared props

Frontend clients cannot import backend Bouncer policies. Compute permission flags on the server.

- row-level permissions: transformer variant
- app-level permissions: Inertia shared props or equivalent server response layer

```ts
@inject()
async forDetailedView({ bouncer }: HttpContext) {
  const policy = bouncer.with(PostPolicy)

  return {
    ...this.toObject(),
    permissions: {
      edit: await policy.allows('edit', this.resource),
      delete: await policy.allows('delete', this.resource),
    },
  }
}
```

Do not duplicate authorization logic in React/API clients.

## Dependency injection in transformers

Transformer methods support method injection with `@inject()`. Constructor injection is not supported for transformers. Inject `HttpContext` or services only into transformer methods that need them.

```ts
import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'

@inject()
async forDetailedView({ bouncer }: HttpContext) {
  // ...
}
```

Dependency injection happens during serialization, not when `transform(...)` is called.

## Passing custom data to transformers

If transformation needs additional precomputed context, pass it as extra arguments after the resource.

```ts
export default class PostTransformer extends BaseTransformer<Post> {
  constructor(
    resource: Post,
    protected likedPostIds: number[],
  ) {
    super(resource);
  }

  toObject() {
    return {
      ...this.pick(this.resource, ["id", "title"]),
      liked: this.likedPostIds.includes(this.resource.id),
    };
  }
}
```

```ts
return serialize(PostTransformer.transform(posts, likedPostIds));
```

Use this for already-computed context. Do not use transformer constructors to smuggle request payloads or business workflow state.

## Type safety: no `any`, broad `unknown`, or `object` in transformer output

Transformer output drives generated frontend types. Broad types weaken or break inference.

Avoid:

```ts
// ❌ Wrong
metadata: Record<string, unknown>;
settings: object;
payload: any;
```

Prefer concrete types from models/domain types:

```ts
type JsonPrimitive = string | number | boolean | null;

type PublicMetadata = Record<string, JsonPrimitive>;
```

If a model column is typed as `unknown`, `any`, or `object`, fix the model/schema typing instead of casting inside the transformer.

```ts
// ✅ Fix model type
@column()
declare metadata: Record<string, string | number | boolean | null>
```

```ts
// ❌ Wrong: transformer cast hides model typing problem
metadata: this.resource.metadata as Record<string, string | number | boolean | null>;
```

Enum/database literal types should also be fixed at the model/schema layer so `this.pick(...)` infers correctly.

## No transformer response helpers

Do not create helpers that manually serialize models.

```ts
// ❌ Wrong
function postToJson(post: Post) {}
function serializePostForApi(post: Post) {}
```

Use transformer variants:

```ts
PostTransformer.transform(post).useVariant("toPublicApi");
```

## Do not perform database queries in transformers

Transformers serialize already-loaded data. They must not issue database queries to fix missing eager loads.

```ts
// ❌ Wrong
async toObject() {
  const comments = await Comment.query().where('postId', this.resource.id)
  return { ...this.pick(this.resource, ['id']), comments }
}
```

Load data before serialization:

```ts
const post = await Post.query().preload("comments").firstOrFail();

return serialize(PostTransformer.transform(post));
```

Small injected services for formatting or permission checks may be acceptable. Data fetching belongs in controllers/actions/query layer.

## Review checklist

Before finishing response/serialization work, verify:

- [ ] structured JSON/Inertia model data uses transformers
- [ ] controllers do not manually build model response objects
- [ ] new response contexts are transformer variants
- [ ] `.transform()` is used for both items and collections; no manual maps
- [ ] paginated Lucid data uses `.paginate(rows, metadata)`
- [ ] relationships are eager-loaded before transformation
- [ ] optional relationships use `whenLoaded(...)`
- [ ] frontend uses generated `Data` types instead of duplicated response types
- [ ] frontend does not import backend models/services/transformers
- [ ] permission flags are computed server-side in transformer variants/shared props
- [ ] transformer methods do not query the database
- [ ] transformer output contains no `any`, broad `unknown`, or `object` types
- [ ] model/schema typing is fixed instead of casting in transformers
- [ ] no response-shaping helper was added instead of a transformer/variant
