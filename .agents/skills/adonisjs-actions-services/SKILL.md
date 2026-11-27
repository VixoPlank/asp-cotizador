---
name: adonisjs-actions-services
description: Use when creating or refactoring AdonisJS business logic, domain workflows, state transitions, model mutations, external integrations, reusable services, controller delegation, jobs, listeners, or deciding where code belongs. Enforces Actions for application/business use cases and Services for external systems/infrastructure.
---

# AdonisJS Actions and Services

AdonisJS gives you controllers, middleware, validators, policies, models, events, jobs, dependency injection, and an organized `app/` directory for domain logic. Use those pieces deliberately. Do not turn controllers or generic services into dumping grounds for business workflows.

This is a project architecture convention built on top of AdonisJS primitives: **Actions** represent application use cases/business operations; **Services** wrap external systems or infrastructure capabilities.

## Prime rule

- **Action** = one business use case with one `execute()` method.
- **Service** = wrapper around an external system/infrastructure capability with cohesive methods.

Controllers, jobs, listeners, commands, and webhook handlers call actions. Actions may call services. Services should not call actions.

```text
HTTP controller / Job / Listener / Command
  -> validate/authorize/context boundary
  -> Action.execute(input)
    -> models/transactions/domain rules/events/jobs
    -> Services for external systems
```

## What belongs in an Action

Create an action when code does any of the following:

- coordinates a business workflow
- mutates application state
- touches multiple models/tables
- enforces domain invariants
- performs a lifecycle transition
- requires idempotency
- emits events or dispatches jobs
- wraps a database transaction for a use case
- is called from more than one entry point, such as HTTP + job/webhook
- would make a controller large or branchy

Examples:

```text
RegisterUserAction
CreateOrderCheckoutAction
CancelSubscriptionAction
ApprovePaymentReceiptAction
SettleProviderPaymentAction
InviteTeamMemberAction
```

## Action shape

Actions are classes with a single public `execute()` method. Use concrete input and return types.

```ts
import { inject } from "@adonisjs/core";
import User from "#models/user";
import MailService from "#services/mail_service";

type RegisterUserInput = {
  email: string;
  password: string;
  name: string;
};

type RegisterUserResult = {
  user: User;
};

@inject()
export default class RegisterUserAction {
  constructor(protected mail: MailService) {}

  async execute(input: RegisterUserInput): Promise<RegisterUserResult> {
    const user = await User.create({
      email: input.email,
      password: input.password,
      name: input.name,
    });

    await this.mail.sendWelcomeEmail(user);

    return { user };
  }
}
```

Controller usage:

```ts
import { inject } from "@adonisjs/core";
import { registerUserValidator } from "#validators/users";
import RegisterUserAction from "#actions/register_user_action";

@inject()
export default class UsersController {
  constructor(protected registerUser: RegisterUserAction) {}

  async store({ request, response }: HttpContext) {
    const payload = await request.validateUsing(registerUserValidator);
    const { user } = await this.registerUser.execute(payload);

    return response.redirect().toRoute("users.show", { id: user.id });
  }
}
```

## Actions are not static helper bags

Prefer dependency-injected instances over static `execute` calls. AdonisJS dependency injection can construct controllers, middleware, policies, listeners, and other framework classes; injected action instances keep dependencies explicit and testable.

```ts
// ✅ Correct
@inject()
export default class OrdersController {
  constructor(protected createOrder: CreateOrderAction) {}

  async store(ctx: HttpContext) {
    const order = await this.createOrder.execute(payload);
  }
}
```

```ts
// ❌ Wrong by default
await CreateOrderAction.execute(payload);
```

Static action methods are only acceptable if the project has intentionally standardized that pattern and the action has no dependencies. Even then, prefer instance actions for consistency and testability.

## Actions receive trusted input

Actions should receive already-validated, typed input from the boundary layer.

- HTTP controllers validate with Vine before calling actions.
- Jobs/commands validate or construct typed input before calling actions.
- Webhook handlers verify/parse provider payloads before calling actions.

Do not pass `HttpContext`, raw `request`, raw `params`, or unvalidated `unknown` payloads into actions.

```ts
// ✅ Correct
const payload = await request.validateUsing(createOrderValidator);
await this.createOrder.execute(payload);
```

```ts
// ❌ Wrong
await this.createOrder.execute(ctx);
await this.createOrder.execute(request.all());
```

Exception: an action may accept explicit actor/context data as concrete fields.

```ts
type CreateOrderInput = {
  actorId: string;
  accountId: string;
  items: Array<{ priceId: string; quantity: number }>;
};
```

## Authorization boundary

Controllers should usually authorize before calling actions. If the action can be called from multiple entry points and authorization is part of the use case, model it explicitly.

Good options:

1. Controller/middleware authorizes, action assumes authorized input.
2. Action accepts an actor/authorizer/context and performs Bouncer checks intentionally.

Do not hide permission checks in random services or private helpers.

```ts
// ✅ Controller authorizes
await bouncer.with(OrderPolicy).authorize("create");
await this.createOrder.execute(payload);
```

```ts
// ✅ Action explicitly models actor when needed
type CancelSubscriptionInput = {
  actorId: string;
  subscriptionId: string;
  reason: string | null;
};
```

## Transactions belong around use cases

When a workflow must update multiple records atomically, the action should own the transaction boundary for that use case.

```ts
import db from "@adonisjs/lucid/services/db";

export default class CreateOrderAction {
  async execute(input: CreateOrderInput): Promise<Order> {
    return db.transaction(async (trx) => {
      const order = new Order();
      order.useTransaction(trx);
      order.merge({ customerId: input.customerId });
      await order.save();

      for (const item of input.items) {
        await OrderItem.create({ orderId: order.id, ...item }, { client: trx });
      }

      return order;
    });
  }
}
```

Keep external side effects outside transactions when possible. If a side effect must happen after commit, use an outbox/event/job pattern rather than calling providers mid-transaction.

## Events and listeners

Use AdonisJS events to decouple side effects from the main workflow. The docs recommend event-driven architecture for tasks like emails, analytics, provisioning, and other side effects.

Actions are good places to dispatch domain/application events after the relevant state change.

```ts
import { events } from "#generated/events";

await events.UserRegistered.dispatch(user);
```

Listeners can then use injected services to perform side effects.

```ts
@inject()
export default class SendWelcomeEmail {
  constructor(protected mail: MailService) {}

  async handle(event: UserRegistered) {
    await this.mail.sendWelcomeEmail(event.user);
  }
}
```

Do not stuff all side effects into controllers just because the request initiated the workflow.

## What belongs in a Service

Use a service for external systems, infrastructure, or cohesive reusable capabilities that are not themselves a business use case.

Examples:

```text
StripeService
S3StorageService
MailService
PdfRendererService
CacheService
RateLimitService
ProviderWebhookVerifier
```

Service characteristics:

- cohesive set of related methods
- wraps external SDK/API/infrastructure
- reusable by multiple actions/listeners/jobs
- injectable with `@inject()` when it has dependencies
- does not know about HTTP controllers
- does not own broad business workflows

```ts
import { inject } from "@adonisjs/core";

@inject()
export default class PaymentProviderService {
  async createPaymentIntent(input: ProviderPaymentIntentInput): Promise<ProviderPaymentIntent> {
    // external SDK/API call
  }

  async refundPayment(input: ProviderRefundInput): Promise<ProviderRefund> {
    // external SDK/API call
  }
}
```

## Services are not domain junk drawers

Do not create vague services that mix validation, authorization, response shaping, and domain workflows.

```ts
// ❌ Wrong
export default class BillingService {
  parseRequestBody() {}
  checkCanRefund() {}
  createInvoiceAndPaymentIntent() {}
  serializeInvoice() {}
  sendProviderRequest() {}
}
```

Split by responsibility:

```text
CreateInvoiceAction
CreatePaymentIntentAction
InvoicePolicy
InvoiceTransformer
PaymentProviderService
```

## Actions may call services; services should not call actions

Keep dependency direction clear.

```text
Action -> Service -> external system
Action -> Model/database
Action -> Event/job
```

Avoid:

```text
Service -> Controller
Service -> HttpContext
Service -> Action
Service -> Transformer
```

If a service starts coordinating domain workflows, rename/refactor it into an action and keep only external/infrastructure methods in the service.

## Models are not action replacements

Lucid models represent persistence and relationships. They may contain small model-level behavior, computed properties, scopes, and hooks. Do not put application workflows that coordinate unrelated models or external services inside model methods.

Good model responsibilities:

- relationships
- query scopes
- computed properties
- persistence hooks directly tied to the model
- small invariants local to the model

Bad model responsibilities:

```ts
// ❌ Wrong
await subscription.cancelAndCreateFinalInvoiceAndSendWebhook();
```

Use an action:

```ts
await this.cancelSubscription.execute({ subscriptionId, reason });
```

## Controllers stay thin

Controllers should not contain business workflows. They validate, authorize, call an action, and return.

```ts
// ✅ Correct
const payload = await request.validateUsing(cancelSubscriptionValidator);
const subscription = await Subscription.findOrFail(payload.params.id);
await bouncer.with(SubscriptionPolicy).authorize("cancel", subscription);
await this.cancelSubscription.execute({ subscriptionId: subscription.id, ...payload });
return response.redirect().back();
```

## Jobs, commands, and webhook handlers should call actions

If a job/command/webhook performs the same business use case as HTTP, call the same action. Do not duplicate the workflow.

```ts
export default class ApplyScheduledChangesJob {
  constructor(protected applyScheduledChanges: ApplyScheduledChangesAction) {}

  async handle() {
    await this.applyScheduledChanges.execute({ now: DateTime.utc() });
  }
}
```

If the job framework does not construct jobs through the AdonisJS container, use the container deliberately according to AdonisJS DI docs rather than manually new-ing dependency graphs.

## Types and imports

- Use concrete `type` aliases for action inputs/results.
- Do not use `any`.
- Avoid `unknown`; validate external unknowns at the boundary.
- Do not import injectable classes with `import type`; AdonisJS DI needs runtime class values.
- Services/actions imported for DI must be value imports.

```ts
// ✅ Correct for DI
import CreateOrderAction from "#actions/create_order_action";

// ❌ Wrong for DI constructor params
import type CreateOrderAction from "#actions/create_order_action";
```

## Naming and placement

General conventions:

```text
app/actions/<domain>/<verb_noun>_action.ts
app/services/<system_or_capability>/<name>_service.ts
```

Examples:

```text
app/actions/orders/create_order_action.ts
app/actions/subscriptions/cancel_subscription_action.ts
app/services/payments/stripe_service.ts
app/services/storage/avatar_storage_service.ts
```

Keep filenames consistent with the host project's naming convention.

## Review checklist

Before finishing business-logic work, verify:

- [ ] controller/job/listener delegates use-case behavior to an action
- [ ] action has one public `execute()` method
- [ ] action input and result are concrete `type` aliases
- [ ] no raw `HttpContext`, request, response, or unvalidated body is passed into an action
- [ ] authorization boundary is explicit
- [ ] transaction boundary lives in the action when multiple writes must be atomic
- [ ] external systems are wrapped by services
- [ ] services do not perform broad domain workflows
- [ ] services do not depend on controllers, transformers, or `HttpContext`
- [ ] events/jobs are used for decoupled side effects when appropriate
- [ ] injectable classes are value imports, not `import type`
- [ ] no new generic `*Service` or `*Helper` became a dumping ground
