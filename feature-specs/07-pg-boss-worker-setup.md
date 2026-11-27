Read `context/architecture-context.md` before starting.

Set up the standalone `pg-boss` background job queue inside PostgreSQL (zero Redis) so the Next.js app can enqueue durable jobs and a separate worker process can execute them.

## Implementation

1. Install `pg-boss`.
2. Create `lib/queue.ts`:
   - Exports a cached `getQueue()` helper that connects `pg-boss` to `DATABASE_URL` so Next.js API routes can call `boss.send(queueName, payload)`.
   - Defines typed job names and payload interfaces:
     - `telegram-campaign-broadcast`
     - `campaign-settlement-sweep`
     - `settle-campaign`
     - `oauth-token-refresh`
3. Create `worker/index.ts`:
   - Bootstraps `pg-boss`, registers all queue workers (with stub handlers initially), registers the 15-minute `campaign-settlement-sweep` cron schedule, and handles `SIGINT`/`SIGTERM` graceful shutdown.
4. Add `"worker": "tsx worker/index.ts"` script to `package.json`.

## Check When Done

- `npm run worker` starts cleanly and connects to PostgreSQL without errors.
- Enqueuing a test job from a Next.js route is picked up and logged by `worker/index.ts`.
- Graceful shutdown closes `pg-boss` cleanly.
- `npm run build` passes.
