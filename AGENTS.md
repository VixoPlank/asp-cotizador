# AGENTS.md

AdonisJS 7 + Inertia/React + TypeScript + PostgreSQL

> Detailed rules live in `.agents/skills/*`. This file is the quick-reference contract for agents working in this codebase and similar AdonisJS projects.

## Prime Directive

This is an AdonisJS application, not an Express app with extra folders.

Use framework guarantees before inventing helpers:

- VineJS validators for all HTTP input
- Auth guards and middleware for authentication/context setup
- Bouncer abilities and policies for authorization
- Resource-driven controllers for HTTP orchestration
- Actions for business use cases and state transitions
- Services for external systems/infrastructure
- Transformers for JSON/Inertia response shapes
- Global exception handling and custom exceptions for failures
- Lucid models/query scopes for persistence behavior
- Jobs/events/listeners for async or decoupled side effects

Do not bypass these with raw request handling, private controller helpers, manual response mapping, ad-hoc auth checks, or broad try/catch blocks.

## Commands

Use Node.js 24 and the pnpm version pinned in `package.json`. Install with
`pnpm install --frozen-lockfile`; commit `pnpm-lock.yaml`, not npm/yarn lockfiles.

```bash
# Testing (Japa)
pnpm test
node ace test --files="tests/unit/example.spec.ts"
node ace test --tests="test name"
node ace test --groups="Group Name"

# Code quality
pnpm run lint
pnpm run fix
pnpm run format
pnpm run typecheck

# Build/dev
pnpm run build
pnpm run dev
pnpm run start

# Common scaffolding
node ace make:controller posts --resource
node ace make:validator post
node ace make:policy post
node ace make:middleware EnsureSomething
node ace make:transformer post
node ace make:job process_something_job
```

Do not start the dev server if the environment says it is already running.

## File Naming

| Location              | Convention           | Notes                                                        |
| --------------------- | -------------------- | ------------------------------------------------------------ |
| `app/`                | `snake_case.ts`      | controllers, models, middleware, policies, services, actions |
| `app/controllers/`    | `*_controller.ts`    | resource/workflow controllers                                |
| `app/validators/`     | resource/action file | one file may export multiple validators for a resource       |
| `app/transformers/`   | `*_transformer.ts`   | output contracts                                             |
| `app/jobs/`           | `*_job.ts`           | required for job discovery in many projects                  |
| `inertia/components/` | `kebab-case.tsx`     | frontend components                                          |
| `inertia/pages/`      | `kebab-case.tsx`     | matches page names/routes                                    |
| `tests/`              | `*.spec.ts`          | Japa tests                                                   |

## Imports

- Backend: use subpath imports such as `#models/*`, `#actions/*`, `#services/*`, `#validators/*`, `#policies/*`, `#transformers/*`.
- Frontend: use the project frontend aliases and generated types such as `Data` from generated transformer output.
- Relative imports are acceptable for same-directory siblings.
- Do not import backend code into frontend code. Frontend receives JSON plus generated types.
- Do not use `import type` for classes that AdonisJS dependency injection must resolve at runtime.

## Hard Rules

### Validation

- Every external input must pass through Vine before use.
- Validate body, params, query, headers, cookies, and files as needed.
- Do not use `request.all()`, `request.only()`, `request.input()`, `request.qs()`, or direct `params.*` as application input.
- Validation failures should bubble to AdonisJS exception handling by default.
- See `adonisjs-request-validation`.

### Authorization

- Authentication is not authorization.
- Use middleware/auth guards to identify the actor.
- Use Bouncer abilities/policies for permissions, roles, ownership, scopes, and protected resources.
- Do not write raw role checks or private controller auth helpers.
- Authorize mutating actions directly, not only form/render routes.
- See `adonisjs-authorization-bouncer`.

### Controllers

- Controllers validate, authorize, delegate, and return.
- Prefer resourceful methods: `index`, `create`, `store`, `show`, `edit`, `update`, `destroy`.
- Split mega-controllers into focused resource/workflow controllers.
- Cross-cutting request behavior belongs in middleware.
- Business workflows belong in actions.
- Response shapes belong in transformers.
- See `adonisjs-controller-architecture`.

### Actions vs Services

- Action = one business use case, one `execute()` method.
- Service = external system or infrastructure wrapper.
- Controllers/jobs/listeners/commands call actions.
- Actions may call services; services should not call actions.
- Actions receive trusted typed input, not `HttpContext` or raw request data.
- See `adonisjs-actions-services`.

### Transformers

- Use transformers for structured JSON/Inertia responses.
- Use `Transformer.transform(...)` for both items and collections.
- Use variants via `.useVariant(...)` for alternate output shapes.
- Use dedicated transformers for command/result envelopes; nest related transformer resources instead of spreading them.
- Use `Transformer.paginate(rows, metadata)` for paginated Lucid data.
- Do not manually map model response objects in controllers/helpers.
- Fix broad `any`/`unknown`/`object` output types at model/domain type level.
- See `adonisjs-transformers`.

### Error Handling

- Let framework/domain exceptions bubble by default.
- Do not wrap every controller in broad try/catch.
- Use custom exceptions for domain failures.
- Global exception handler owns cross-cutting API/error page formatting.
- Actions throw domain errors; they do not return HTTP responses.
- Log caught unexpected errors structurally with `{ err: error }`.
- See `adonisjs-error-handling`.

### Helper Discipline

- Before adding a helper, check whether the correct home is Vine, middleware, Bouncer, action, service, transformer, model scope, or exception handler.
- Do not add helpers that parse requests, authorize, shape responses, hide idempotency, or orchestrate business workflows.
- Helpers must be pure, small, concretely typed, and not erase framework guarantees.
- See `adonisjs-no-helper-creep`.

### TypeScript

- Avoid `any`; never use `as any`.
- Avoid broad `unknown`/`object` in public response types and Inertia props.
- Prefer concrete type aliases for inputs/results/props.
- Avoid type assertions unless there is no better model/domain typing fix.
- Fix enum/JSON column typing at the model/schema layer, not in transformers.
- See `adonisjs-typescript-rules`.

### Inertia / Frontend

- Pass transformer resources directly to `inertia.render()`.
- Do not duplicate shared prop names in page props.
- Do not import backend models/services/transformers into frontend code.
- Use generated `Data` types for transformer output.
- Inertia actions should redirect/flash/use errors; do not return ad-hoc JSON for form flows.

### Testing

- Use Japa `client.visit("route.name", params?)` for HTTP/API/Inertia tests, not `client.get/post/patch/delete()` path calls.
- Route names, params, query, body, and response types come from the Tuyau-backed API client augmentation.
- Prefer `response.body()` on the returned payload; do not assume a top-level `data` wrapper unless the route explicitly returns one.
- Regenerate route types with `pnpm run tuyau:api` when new/changed routes are not reflected in tests.
- Database-mutating functional test groups should use `testUtils.db().wrapInGlobalTransaction()`.
- See `adonisjs-testing`.

## Review Checklist

Before finishing a change, verify:

- [ ] HTTP input is validated with Vine, including params/query when used
- [ ] permissions use middleware/Bouncer, not ad-hoc checks
- [ ] controller remains thin and resource/workflow-focused
- [ ] business workflow is in an action
- [ ] external systems are wrapped by services
- [ ] response shape is a transformer/variant
- [ ] errors use exceptions/global handler rather than ad-hoc JSON branches
- [ ] no new helper bypasses framework primitives
- [ ] generated/backend types remain concrete and typecheck passes
- [ ] HTTP tests use `client.visit()` route names for type safety
