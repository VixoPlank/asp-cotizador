---
name: adonisjs-repl
description: "Use when inspecting or debugging the live AdonisJS application from an agent: quick Lucid queries, testing model relations/scopes, resolving DI actions/services, checking config/routes/services, or running small one-off experiments through `node ace repl` without adding temporary app code."
---

# AdonisJS REPL for Agents

Use `node ace repl` as a fast, framework-booted scratchpad. It starts the app in the `repl` environment with the IoC container, subpath imports, providers, and configured database/services available.

Prefer the REPL for **read-heavy investigation and tiny experiments** before writing code. Do not use it as a replacement for tests, migrations, seeders, actions, or commands.

## Start with the agent-safe pattern

For non-interactive agent work, run a single async expression through a heredoc. Keep all dependent statements inside one async IIFE so piped stdin cannot race ahead of pending awaits.

```bash
node ace repl <<'EOF'
await (async () => {
  const User = await importDefault('#models/user')
  const users = await User.query().select('id', 'email').limit(5)

  console.log(JSON.stringify(users.map((user) => user.serialize()), null, 2))
})()
.exit
EOF
```

Rules for heredoc usage:

- **Do not split dependent commands across REPL prompts** in piped stdin.
- **Do not rely on `loadModels()`, `loadDb()`, or other `load*` context helpers in heredocs** when the next line depends on the loaded variable; queued stdin can run the next line before the helper finishes or before its notification completes.
- Prefer direct imports and local variables inside one async IIFE.
- Print machine-readable output with `console.log(JSON.stringify(..., null, 2))`.
- End with `.exit` after the IIFE.

Bad in heredocs:

```bash
node ace repl <<'EOF'
const User = await importDefault('#models/user')
// User may still be undefined in piped mode
await User.query().limit(1)
.exit
EOF
```

Good:

```bash
node ace repl <<'EOF'
await (async () => {
  const User = await importDefault('#models/user')
  console.log(await User.query().limit(1))
})()
.exit
EOF
```

## Useful REPL helpers

Run interactively or via a pty/expect-style tool when you want prompt-by-prompt state:

```bash
node ace repl
```

Inside the REPL:

```js
.ls                         // list helpers and context properties
const User = await importDefault('#models/user')
await User.all()
const action = await make(await importDefault('#actions/some_action'))
await action.execute(input)
.exit                       // or Ctrl+D
```

Common helpers:

- `importDefault('#models/user')` - import a default export using project aliases.
- `make(ClassOrBinding, runtimeValues?)` - resolve a class/service through the IoC container.
- `loadModels()` - interactive only; exposes models as `models.*`.
- `loadDb()` - interactive only; exposes Lucid database as `db`.
- `loadRouter()`, `loadConfig()`, `loadHash()`, `loadHelpers()` - interactive convenience loaders.
- `.editor` - enter multi-line mode in a human/pty interactive session.

## Direct imports that work well in heredocs

Use direct imports instead of `load*` helpers for reliable scripted runs.

```bash
node ace repl <<'EOF'
await (async () => {
  const db = (await import('@adonisjs/lucid/services/db')).default
  const config = (await import('@adonisjs/core/services/config')).default
  const hash = (await import('@adonisjs/core/services/hash')).default

  const rows = await db.rawQuery('select 1 as ok')
  console.log(JSON.stringify({ rows: rows.rows, driver: config.get('database.connection') }))
})()
.exit
EOF
```

## Resolve actions/services with DI

Use `make()` when a class has injected dependencies. Import the class, then resolve it through the container.

```bash
node ace repl <<'EOF'
await (async () => {
  const MyAction = await importDefault('#actions/my_action')
  const action = await make(MyAction)

  const result = await action.execute({ /* trusted test input */ })
  console.log(JSON.stringify(result, null, 2))
})()
.exit
EOF
```

Do not pass `HttpContext` or raw HTTP-like input to actions. If you discover a workflow needs request validation, authorization, or response shaping, implement it in the normal AdonisJS layers instead of hiding it in a REPL snippet.

## Lucid inspection patterns

```bash
node ace repl <<'EOF'
await (async () => {
  const User = await importDefault('#models/user')

  const rows = await User.query()
    .preload('companies')
    .orderBy('created_at', 'desc')
    .limit(3)

  console.log(JSON.stringify(rows.map((row) => row.serialize()), null, 2))
})()
.exit
EOF
```

For aggregate results, read `$extras`:

```bash
node ace repl <<'EOF'
await (async () => {
  const User = await importDefault('#models/user')
  const counts = await User.query().count('* as total')

  console.log(JSON.stringify(counts.map((row) => row.$extras), null, 2))
})()
.exit
EOF
```

## Safety rules

- Default to reads. Ask before destructive writes unless the user explicitly requested a data change.
- Never run broad `delete`, `truncate`, bulk updates, or irreversible external side effects from REPL.
- If you must test a write, prefer a transaction that rolls back, a dedicated test record, or a proper Japa test.
- Do not paste secrets into commands or docs lookups.
- Do not commit REPL-only discoveries as app code without moving them into the right primitive: validator, policy, action, service, transformer, model scope, job, or test.

## When not to use REPL

- Use Japa tests for reproducible behavior and regressions.
- Use migrations/seeders for schema or repeatable data setup.
- Use Ace commands for repeatable operational tasks.
- Use controllers/actions/services/jobs for application behavior.

## Verified notes for this project

- `node ace repl --help` confirms the command boots the app and IoC container.
- `.ls` shows core helpers plus project/package helpers such as `loadModels`, `loadDb`, `loadFactories`, `loadRedis`, and `loadCache`.
- `importDefault('#models/user')` and `make(await importDefault('#actions/...'))` work reliably in heredoc mode when kept in a single async IIFE.
- `loadModels()` works interactively after waiting for the next prompt, but it is unreliable for queued heredoc commands that immediately use `models`.
