---
name: adonisjs-pagination
description: Handle pagination with BaseSerializer in AdonisJS. Use when creating paginated API responses, working with ModelQueryBuilder paginate(), or reshaping pagination metadata. Covers BaseSerializer usage and pagination patterns.
---

# Pagination with BaseSerializer

Pagination in AdonisJS v2.0.0+ uses `Transformer.paginate()` for creating paginated data. Use `BaseSerializer` (extend it) only for API responses when you need to wrap data or reshape metadata.

## Basic Pagination Pattern

For both Inertia and API responses, use `Transformer.paginate()`:

```typescript
import BrandTransformer from '#transformers/brand_transformer'

// In your controller
async index(ctx: HttpContext) {
  const brands = await Brand.query().paginate(1, 10)

  // Create paginated result
  const paginated = BrandTransformer.paginate(brands.all(), brands.getMeta())

  // For Inertia: pass directly
  return inertia.render('brands/index', { brands: paginated })

  // For API: pass to serializer (see Custom API Serializer section)
}
```

## Custom API Serializer

For API responses, extend `BaseSerializer` (it's abstract) to wrap data and reshape pagination metadata:

```typescript
import { BaseSerializer } from '@adonisjs/core/transformers'

class ApiSerializer extends BaseSerializer<{
  Wrap: 'data'
  PaginationMetaData: {
    totalItems: number
    currentPage: number
    totalPages: number
  }
}> {
  wrap: 'data' = 'data'

  definePaginationMetaData(metaData: any): {
    totalItems: number
    currentPage: number
    totalPages: number
  } {
    return {
      totalItems: metaData.total,
      currentPage: metaData.current,
      totalPages: metaData.lastPage,
    }
  }
}

// Usage in controller
async index(ctx: HttpContext) {
  const brands = await Brand.query().paginate(1, 10)

  // Create paginated result
  const paginated = BrandTransformer.paginate(brands.all(), brands.getMeta())

  // Serialize for API response
  const serializer = new ApiSerializer(ctx.containerResolver)
  const serialized = await serializer.serialize(paginated)

  return ctx.response.json(serialized)
  // Response: { data: [...], metadata: { totalItems, currentPage, totalPages } }
}
```

## Pagination Metadata

**Important**: Pagination metadata is now accessed via `metadata` (not `meta`):

```typescript
// ✅ Correct: use metadata
const brands = await Brand.query().paginate(1, 10);
const meta = brands.getMeta(); // Returns metadata object

// ❌ Wrong: meta property doesn't exist
const meta = brands.meta; // This won't work
```

## Paginator Changes

The `setMetaData()` method has been removed. Provide all metadata upfront:

```typescript
// ✅ Correct: metadata comes from getMeta()
const brands = await Brand.query().paginate(1, 10);
const meta = brands.getMeta();

// ❌ Wrong: setMetaData() no longer exists
brands.setMetaData({ custom: "value" }); // This method doesn't exist
```

## Inertia Pages with Pagination

For Inertia pages, use `Transformer.paginate()` directly:

```typescript
async index(ctx: HttpContext) {
  const brands = await Brand.query().paginate(1, 10)

  return inertia.render('admin/brands/index', {
    brands: BrandTransformer.paginate(brands.all(), brands.getMeta()),
  })
}
```

### Frontend Types

Use the `PaginatedProp<T>` type for typed pagination props in Inertia pages:

```typescript
import type { PaginatedProp, Data } from '~/types'

type Props = {
  brands: PaginatedProp<Data.Brand>
}

export default function BrandsIndex({ brands }: Props) {
  return (
    <div>
      {brands.data.map(brand => (
        <div key={brand.id}>{brand.name}</div>
      ))}
      <p>Page {brands.metadata.currentPage} of {brands.metadata.lastPage}</p>
      <p>Total: {brands.metadata.total} items</p>
    </div>
  )
}
```

**Canonical type definitions** from `inertia/types/index.d.ts`:

```typescript
export type PaginationMetadata = {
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

export type PaginatedProp<T> = {
  data: T[];
  metadata: PaginationMetadata;
};
```

**Available Types:**

- `PaginatedProp<T>` - Generic type for paginated results with `data: T[]` and `metadata: PaginationMetadata`
- `PaginationMetadata` - Type for pagination metadata exposed to Inertia pages after serialization

The frontend metadata keys are camelCase:

- `currentPage`, `perPage`, `lastPage`, `firstPage`
- `firstPageUrl`, `lastPageUrl`, `nextPageUrl`, `previousPageUrl`

## Type Safety

Custom serializers provide full type safety:

```typescript
class ApiSerializer extends BaseSerializer<{
  Wrap: "data";
  PaginationMetaData: {
    totalItems: number;
    currentPage: number;
  };
}> {
  wrap: "data" = "data";
  definePaginationMetaData(metaData: any) {
    return {
      totalItems: metaData.total,
      currentPage: metaData.current,
    };
  }
}

// TypeScript knows the exact shape of the response
const brands = await Brand.query().paginate(1, 10);
const paginated = BrandTransformer.paginate(brands.all(), brands.getMeta());
const serializer = new ApiSerializer(ctx.containerResolver);
const result = await serializer.serialize(paginated);
// result.data: transformed items
// result.metadata: { totalItems: number, currentPage: number }
```

## Frontend Type Safety

For Inertia pages, use the `PaginatedProp<T>` and `PaginationMetadata` types from `~/types`:

```typescript
import type { PaginatedProp, PaginationMetadata, Data } from '~/types'

type Props = {
  brands: PaginatedProp<Data.Brand>
}

export default function BrandsIndex({ brands }: Props) {
  // brands.data is typed as Data.Brand[]
  // brands.metadata is typed as PaginationMetadata
  const meta: PaginationMetadata = brands.metadata

  return (
    <div>
      {brands.data.map(brand => (
        <div key={brand.id}>{brand.name}</div>
      ))}
      <p>Page {meta.currentPage} of {meta.lastPage}</p>
      <p>Total: {meta.total} items</p>
    </div>
  )
}
```

**Important**: Inertia/frontend metadata keys are camelCase (`currentPage`, `perPage`, etc.). Lucid backend metadata may be snake_case before serialization, but page props use the serialized camelCase shape.

## Summary

- **Transformer.paginate()**: Use for both Inertia and API responses - `Transformer.paginate(data, metadata)`
- **BaseSerializer**: Abstract class - extend it for API responses when you need to wrap data or reshape metadata
- **Pagination metadata**: Use `getMeta()` from Lucid paginator
- **Custom serializers**: Extend `BaseSerializer` (it's abstract) to wrap data and reshape metadata
- **Type-safe**: Custom serializers provide full TypeScript type inference
- **Frontend types**: Use `PaginatedProp<T>` and `PaginationMetadata` from `~/types` for typed Inertia props
- **Metadata format**: Inertia/frontend props use camelCase keys (`currentPage`, `perPage`, etc.)
