---
name: adonisjs-transmit
description: Use AdonisJS Transmit for real-time communication. Use when subscribing to channels, broadcasting messages, or working with real-time features. Covers subscription patterns, broadcasting, channel authorization, and usage rules.
---

# AdonisJS Transmit Usage

Transmit provides real-time communication via Server-Sent Events (SSE). This skill covers usage patterns only. For setup/implementation, see `adonisjs-transmit-implementation`.

## Frontend: Subscribe to Channels

### Basic Subscription Pattern

```typescript
import { useTransmit } from "~/hooks/use_transmit";
import { usePage } from "@inertiajs/react";
import { useEffect } from "react";

export function MyComponent() {
  const { subscribe } = useTransmit();
  const { user } = usePage().props;

  useEffect(() => {
    if (!user?.id) return;

    const channel = `user.${user.id}.notifications`;
    const unsubscribe = subscribe(channel, (event) => {
      if (event.type === "notification.created") {
        // Handle new notification
      }
    });

    return unsubscribe; // ✅ Always return cleanup
  }, [user?.id, subscribe]);
}
```

### Multiple Event Types

```typescript
const unsubscribe = subscribe(channel, (event) => {
  switch (event.type) {
    case "notification.created":
      // Handle creation
      break;
    case "notification.updated":
      // Handle update
      break;
    case "notification.deleted":
      // Handle deletion
      break;
  }
});
```

## Backend: Broadcast Messages

### Basic Broadcasting

```typescript
// In a service or controller
const transmit = await ctx.app.container.make("transmit");

transmit.broadcast(`user.${userId}.notifications`, {
  type: "notification.created",
  notification: notificationData,
});
```

### Broadcast After Database Commit

```typescript
// ✅ Correct: Broadcast after commit
await trx.commit();

try {
  const transmit = await this.app.container.make("transmit");
  transmit.broadcast(`user.${notifiable.id}.notifications`, {
    type: "notification.created",
    notification: {
      id: notificationId,
      type: notificationData.type,
      content: notificationData.content,
      status: "unseen",
      createdAt: new Date().toISOString(),
    },
  });
} catch (error) {
  // Don't fail main operation if broadcast fails
  console.error("Failed to broadcast notification:", error);
}
```

## Channel Authorization

### Authorize Parameterized Channels

```typescript
// In start/transmit.ts
import transmit from "@adonisjs/transmit/services/main";
import type { HttpContext } from "@adonisjs/core/http";

// User-specific channel
transmit.authorize<{ id: string }>("user/:id/notifications", (ctx: HttpContext, { id }) => {
  return ctx.auth.user?.id === +id;
});

// Room channel with async check
transmit.authorize<{ roomId: string }>("room/:roomId", async (ctx: HttpContext, { roomId }) => {
  const room = await Room.find(roomId);
  return room?.hasMember(ctx.auth.user);
});

// Public channel (any authenticated user)
transmit.authorize("public/announcements", (ctx: HttpContext) => {
  return ctx.auth.user !== null;
});
```

## Channel Naming Conventions

- **User-specific**: `user.{userId}.{resource}` (e.g., `user.123.notifications`)
- **Public**: `public.{resource}` (e.g., `public.announcements`)
- **Room**: `room.{roomId}` (e.g., `room.456`)
- **Team**: `team.{teamId}.{resource}` (e.g., `team.789.updates`)

## Critical Rules

### ✅ Always Authorize Channels

**Never skip authorization** - it's a security risk:

```typescript
// ✅ Correct: Authorize all channels
transmit.authorize<{ id: string }>("user/:id/notifications", (ctx, { id }) => {
  return ctx.auth.user?.id === +id;
});

// ❌ Wrong: No authorization = security vulnerability
```

### ✅ Pattern Matching

- **Channel names**: use dots (`user.123.notifications`)
- **Authorization patterns**: use slashes (`user/:id/notifications`)
- Transmit automatically matches them

### ✅ Frontend Cleanup

Always return unsubscribe function from `useEffect`:

```typescript
useEffect(() => {
  const unsubscribe = subscribe(channel, callback);
  return unsubscribe; // ✅ Required for cleanup
}, [dependencies]);
```

### ✅ Broadcast After Commit

Broadcast after database operations are committed:

```typescript
await trx.commit();
// ✅ Correct: Broadcast after commit
transmit.broadcast(channel, data);

// ❌ Wrong: Broadcast before commit (data might not exist)
```

### ✅ Error Handling

Broadcasting failures should not break the main flow:

```typescript
try {
  transmit.broadcast(channel, data);
} catch (error) {
  console.error("Failed to broadcast:", error);
  // Continue with main operation
}
```

## Common Patterns

### Notification Updates

```typescript
// Backend: Broadcast update
transmit.broadcast(`user.${userId}.notifications`, {
  type: "notification.updated",
  notification: updatedNotification,
});

// Frontend: Handle update
subscribe(channel, (event) => {
  if (event.type === "notification.updated") {
    // Update local state
    setNotifications((prev) =>
      prev.map((n) => (n.id === event.notification.id ? event.notification : n)),
    );
  }
});
```

### Real-time Counters

```typescript
// Backend: Broadcast count update
transmit.broadcast(`user.${userId}.notifications`, {
  type: "count.updated",
  count: unreadCount,
});

// Frontend: Update counter
subscribe(channel, (event) => {
  if (event.type === "count.updated") {
    setUnreadCount(event.count);
  }
});
```

## Summary

- **Subscribe**: Use `useTransmit()` hook, always return unsubscribe
- **Broadcast**: Use `transmit.broadcast()` after database commits
- **Authorize**: Always authorize channels in `start/transmit.ts`
- **Patterns**: Dots in channel names, slashes in authorization patterns
- **Security**: Never skip channel authorization
- **Error handling**: Don't let broadcast failures break main operations
