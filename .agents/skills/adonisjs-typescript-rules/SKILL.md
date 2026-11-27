---
name: adonisjs-typescript-rules
description: Enforce TypeScript rules and conventions for AdonisJS project. Use when writing TypeScript code, fixing type errors, or refactoring. Covers type vs interface, avoiding any/unknown, and proper type handling.
---

# TypeScript Rules

This project has strict TypeScript rules that must be followed.

## Type vs Interface

### ✅ Use `type` for Inertia Props

```typescript
// ✅ Correct: use type for Inertia page props
type Props = {
  user: Data.User;
  brands: Data.Brand[];
};

export default function BrandsIndex({ user, brands }: Props) {
  // ...
}
```

### ✅ Use `type` for Return Types (Non-Transformers)

```typescript
// ✅ Correct: use type for action/service return types
type RegisterUserResult = {
  user: User;
  token: string;
};

export default class RegisterUserAction {
  async execute(data: RegisterData): Promise<RegisterUserResult> {
    // ...
  }
}
```

### ❌ Never Use `interface`

```typescript
// ❌ Wrong: don't use interface
interface Props {
  user: Data.User;
}

interface RegisterUserResult {
  user: User;
}
```

## Never Use `any`

```typescript
// ❌ Wrong: never use any
function process(data: any) {
  // ...
}

// ✅ Correct: let TypeScript infer or use concrete types
function process(data: Record<string, string>) {
  // ...
}

// ✅ Correct: use generics
function process<T>(data: T): T {
  // ...
}
```

## Never Use `as any`

```typescript
// ❌ Wrong: don't cast to any
const result = (data as any).value;

// ✅ Correct: fix type issues properly
// If enum type issue, override in model:
export default class Brand extends BrandSchema {
  declare status: "active" | "draft"; // Override enum type at model level
}
```

## Avoid `unknown` Types

### In Inertia Page Props

```typescript
// ❌ Wrong: unknown breaks Inertia's ExtractProps
type Props = {
  metadata: Record<string, unknown>; // Can cause ExtractProps to resolve to 'never'
};

// ✅ Correct: use concrete types
type Props = {
  metadata: Record<string, string | number | boolean | null>;
};
```

### In Transformer Return Values

**Critical**: Never use `unknown` types in transformer return values. Any `unknown` type at any level of the return object will break variant type inference.

**Fix at the model level:**

```typescript
// ❌ Wrong: model declares unknown
export default class ShippingMethod extends ShippingMethodSchema {
  @column({ prepare: jsonColumn.prepare, consume: jsonColumn.consume })
  declare configuration: Record<string, unknown>; // breaks transformer variants!
}

// ✅ Correct: override with concrete type in model
export default class ShippingMethod extends ShippingMethodSchema {
  @column({ prepare: jsonColumn.prepare, consume: jsonColumn.consume })
  declare configuration: Record<string, string | number | boolean | null>;
}
```

## Avoid Type Assertions

```typescript
// ❌ Wrong: avoid type assertions unless necessary
const user = data as User;
const value = data.value!;

// ✅ Correct: let TypeScript infer or fix types properly
const user: User = data;
const value = data.value ?? defaultValue;
```

## Enum Types in Models

When database schema defines enum fields as `string`, override in model:

```typescript
// Schema: declare status: string
// ✅ Model override:
export default class Brand extends BrandSchema {
  declare status: "active" | "draft"; // Override enum type
}
```

## Shared Props in Inertia

Use shared props from `Data.SharedProps` instead of passing common data separately:

```typescript
// ❌ Wrong: passing organization separately when it's in shared props
return inertia.render("invoices/show", {
  invoice: InvoiceTransformer.transform(invoice),
  organization: { name: organization.name, rut: organization.rut },
});

// ✅ Correct: use shared props
type Props = {
  invoice: Data.Invoice;
} & Data.SharedProps;

export default function InvoiceShow({ invoice, organization }: Props) {
  // organization is available from shared props
}
```

**Rule**: Check `inertia_middleware.ts` to see what's in shared props. Don't pass data that's already shared.

**Critical**: If a prop name in `inertia.render()` matches a shared prop name, TypeScript will throw a type error because the prop is already defined in `Data.SharedProps`. Remove the duplicate prop from the controller:

```typescript
// ❌ Wrong: causes type error - 'organization' already exists in SharedProps
return inertia.render("invoices/show", {
  invoice: InvoiceTransformer.transform(invoice),
  organization: { name: organization.name }, // Type error!
});

// ✅ Correct: remove duplicate prop, use from shared props
return inertia.render("invoices/show", {
  invoice: InvoiceTransformer.transform(invoice),
  // organization is automatically available from shared props
});
```

## Summary

- **Use `type`, never `interface`** for Inertia props and return types
- **Never use `any`** - let TypeScript infer or use concrete types
- **Never use `as any`** - fix type issues properly (e.g., override enum types in models)
- **Avoid `unknown`** in Inertia props and transformer returns - use concrete types
- **Avoid type assertions** (`as`, `!`) unless absolutely necessary
- **Fix enum types at model level**, not in transformers
- **Use shared props** for common data instead of passing separately
