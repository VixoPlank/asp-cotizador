---
name: adonisjs-jobs
description: Create and dispatch BullMQ jobs in AdonisJS. Use when creating background jobs, dispatching async tasks, or working with job queues. Covers job structure, dispatch patterns, and required naming.
---

# AdonisJS Jobs (BullMQ)

Jobs must end with `_job.ts` for auto-discovery. They extend `Job` and implement async processing.

## Required Structure

```typescript
import { Job } from "@nemoventures/adonis-jobs";
import type { BullJobsOptions } from "@nemoventures/adonis-jobs/types";

export type EmailData = {
  to: string;
  subject: string;
  body: string;
};

export type EmailResult = {
  success: boolean;
  messageId?: string;
};

// Must end with _job.ts for auto-discovery
export default class SendEmailJob extends Job<EmailData, EmailResult> {
  static options: BullJobsOptions = {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
  };

  async process(): Promise<EmailResult> {
    // Job logic here
    return {
      success: true,
      messageId: "123",
    };
  }
}
```

## Critical Rules

### ✅ File Naming

```typescript
// ✅ Correct: must end with _job.ts
app / jobs / send_email_job.ts;
app / jobs / process_payment_job.ts;

// ❌ Wrong: missing _job suffix
app / jobs / sendEmail.ts;
```

### ✅ Dispatch Pattern

```typescript
// ✅ Correct: dispatch with data
await SendEmailJob.dispatch({
  to: "user@example.com",
  subject: "Welcome",
  body: "Hello!",
});

// ✅ Correct: dispatch with delay
await SendEmailJob.dispatch(data).with("delay", 1000);

// ✅ Correct: dispatch with priority
await SendEmailJob.dispatch(data).with("priority", 10);
```

## Job Options

Common `BullJobsOptions`:

```typescript
static options: BullJobsOptions = {
  attempts: 3, // Retry attempts
  backoff: {
    type: 'exponential', // or 'fixed'
    delay: 2000, // milliseconds
  },
  removeOnComplete: true, // Remove completed jobs
  removeOnFail: false, // Keep failed jobs for debugging
}
```

## Running Workers

Start queue workers with:

```bash
node ace queue:work
```

## Summary

- **File naming**: Must end with `_job.ts` (required for auto-discovery)
- **Class structure**: Extend `Job<Data, Result>` with `static options` and `async process()`
- **Dispatch**: Use `.dispatch(data)` and chain `.with()` for options
- **Type safety**: Define `Data` and `Result` types
