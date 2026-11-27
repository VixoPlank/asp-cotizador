---
name: adonisjs-routing
description: Use type-safe routing with Tuyau in AdonisJS + Inertia. Use when generating URLs, creating links, or making API calls. Covers urlFor() usage and route parameter patterns.
---

# Type-Safe Routing (Tuyau)

Use `urlFor()` from `@/client` for type-safe route generation.

## Basic Usage

```typescript
import { urlFor } from "@/client";

// Generate URL
const url = urlFor("dashboard");

// Use in router
router.post(urlFor("invitations.store"), formData);

// Use in redirects
return ctx.response.redirect().toRoute("users.edit", { id: user.id });
```

## Route Parameters

```typescript
// With single parameter
urlFor("users.edit", { id: user.id });

// With multiple parameters
urlFor("invitation.show", {
  invitation: invitation.uuid,
});
```

## In React Components

```tsx
import { urlFor } from "@/client";

export default function UserList({ users }: Props) {
  return <Link to={urlFor("users.edit", { id: user.id })}>Edit User</Link>;
}
```

## In Forms

```tsx
<form action={urlFor("invitations.store")}>{/* form fields */}</form>
```

## Summary

- **Import**: `import { urlFor } from '@/client'`
- **Type-safe**: Route names and parameters are type-checked
- **Use everywhere**: Links, forms, redirects, API calls
