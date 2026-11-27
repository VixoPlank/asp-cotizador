---
name: adonisjs-json-columns
description: Define JSON columns in AdonisJS models. Use when creating models with JSON fields, storing metadata, or working with JSON data. Covers jsonColumn utility and type declarations.
---

# JSON Columns

Use the `jsonColumn` utility for JSON fields in models.

## Pattern

```typescript
import { jsonColumn } from "#utils/json_column";

export default class ShippingMethod extends ShippingMethodSchema {
  @column({
    prepare: jsonColumn.prepare,
    consume: jsonColumn.consume,
  })
  declare configuration: Record<string, string | number | boolean | null>;
}
```

## Critical Type Rule

**Never use `unknown` or `any` for JSON column types.** Use concrete types:

```typescript
// ❌ Wrong: unknown breaks transformer variant inference
declare;
configuration: Record<string, unknown>;

// ❌ Wrong: any violates project rules
declare;
configuration: Record<string, any>;

// ✅ Correct: concrete type
declare;
configuration: Record<string, string | number | boolean | null>;
```

## Type Override

If the schema defines the field as `unknown` or `any`, override it in the model:

```typescript
// Schema might define: declare configuration: unknown
// Model overrides:
export default class ShippingMethod extends ShippingMethodSchema {
  @column({ prepare: jsonColumn.prepare, consume: jsonColumn.consume })
  declare configuration: Record<string, string | number | boolean | null>; // Override type
}
```

## Usage

```typescript
const method = await ShippingMethod.create({
  name: "Standard",
  configuration: {
    maxWeight: 10,
    enabled: true,
    description: "Standard shipping",
  },
});

// Access typed configuration
const maxWeight = method.configuration.maxWeight; // TypeScript knows this is number
```

## Summary

- **Use `jsonColumn.prepare` and `jsonColumn.consume`** in column decorator
- **Declare concrete types**, never `unknown` or `any`
- **Override schema types** in model if needed
- **Fix at model level**, not in transformers
