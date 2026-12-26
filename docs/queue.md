# Review and indexing workers

The web process accepts signed GitHub deliveries even while RabbitMQ is offline. It returns HTTP 202 after PostgreSQL commits the receipt and dispatch intent. One GitHub repository connected by two users produces one review and one charge **per connection** for a PR head. Replayed deliveries and distinct deliveries for the same revision reuse the existing job. An exhausted connection gets no job or charge.

```mermaid
flowchart LR
  Hook[Signed PR webhook] --> Tx[Receipt + dispatch outbox]
  Connect[Connect repository] --> IndexTx[Connection + index outbox]
  Tx --> Relay[PostgreSQL outbox relay]
  IndexTx --> Relay
  Relay -->|persistent ID message| Exchange[RabbitMQ direct exchange]
  Exchange --> Dispatch[dispatch-review]
  Dispatch --> ReviewTx[Quota + QUEUED review + generation outbox]
  ReviewTx --> Relay
  Exchange --> Review[generate-review]
  Exchange --> Index[index-repo]
  Review --> State[Fetch → retrieve → generate → post]
  State --> Comment[GitHub comment + stored ID + DONE]
  Index --> Vectors[Pinecone upsert + indexedAt]
  Dispatch --> Retry[TTL retry queues]
  Review --> Retry
  Index --> Retry
  Retry -->|dead-letter after delay| Exchange
  Review -->|final failure| DLQ[Per-job dead-letter queue]
  Dispatch -->|final failure| DLQ
  Index -->|final failure| DLQ
```

## Run

Use a **long-running host** for the worker. Vercel serverless can host the Next.js web application. The worker needs a persistent AMQP connection, a polling relay and time to drain active jobs. With a configured database and broker, run `npx prisma migrate deploy` and `npm run worker`. Point the web app and worker at the same Postgres database. Configure provider credentials only on services that use them.

For local development copy `.env.example` to `.env`, configure live providers as needed, then run `docker compose up --build -d`. Compose uses persistent volumes and local-only ports for Postgres, RabbitMQ management (15672), AMQP (5672) and worker health (8081). Choose distinct URL-safe local passwords in `COMPOSE_POSTGRES_PASSWORD` and `COMPOSE_RABBIT_PASSWORD` and match the local client URLs to them. Supply private credentials and TLS for hosted infrastructure. The Compose worker applies migrations on startup.

| Setting              |             Default | Purpose                                                                                       |
| -------------------- | ------------------: | --------------------------------------------------------------------------------------------- |
| `RABBITMQ_URL`       | required for worker | Worker broker URL. Use amqps for TLS.                                                         |
| `QUEUE_PREFETCH`     |                   4 | Maximum outstanding deliveries per consumer. Each worker registers two consumers.             |
| `QUEUE_MAX_ATTEMPTS` |                   5 | Initial delivery plus delayed attempts.                                                       |
| `QUEUE_RETRY_MS`     |                1000 | First delay. Each successive delay doubles.                                                   |
| `WORKER_HEALTH_PORT` |                8081 | GET /health returns 200 once the relay can poll PostgreSQL and both consumers are registered. |

## Broker declarations

The worker asserts `prism.jobs` as a durable direct exchange (`autoDelete=false`, `internal=false`, no exchange arguments). Each queue is durable, non-exclusive and non-auto-deleting. Bindings have no arguments. For each job name J (`index-repo` or `generate-review`), the queue name is `prism.` plus its binding key:

The minimum RabbitMQ version for these arguments is **3.10**, with the `stream_queue` feature flag enabled. That release introduced quorum queue message TTL and at-least-once dead lettering. Compose and integration tests use **4.4.1-management**. [RabbitMQ dead-lettering requirements](https://www.rabbitmq.com/blog/2022/03/29/at-least-once-dead-lettering) · [Quorum queue delivery limits](https://www.rabbitmq.com/docs/quorum-queues#poison-message-handling)

Every queue declares `x-queue-type=quorum` and `x-delivery-limit=QUEUE_DELIVERY_LIMIT` (default 20). The following additional arguments apply.

| Binding key | Additional arguments                                                                                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| J           | `x-dead-letter-exchange=prism.jobs`, `x-dead-letter-routing-key=J.dead`, `x-dead-letter-strategy=at-least-once`, `x-overflow=reject-publish`                                      |
| J.dead      | None                                                                                                                                                                              |
| J.retry.N   | `x-message-ttl=QUEUE_RETRY_MS × 2^(N−1)`, `x-dead-letter-exchange=prism.jobs`, `x-dead-letter-routing-key=J`, `x-dead-letter-strategy=at-least-once`, `x-overflow=reject-publish` |

N runs from 1 through MAX_ATTEMPTS−1. A handler error follows the application's delayed retry sequence. If a consumer repeatedly loses its channel before acknowledging the same delivery, the broker sends the job directly to J.dead once the delivery limit is exceeded. Messages use persistent delivery mode 2, mandatory routing, manual acknowledgements and per-consumer prefetch.

Queue declaration arguments are immutable. Drain and recreate the affected queues before changing the delivery limit, routing arguments or retry TTLs. Follow **Routine deploys** in [the migration guide](migrations.md).

## Delivery and recovery

The GitHub PR endpoint commits the delivery receipt and its `dispatch-review` intent before acknowledging GitHub. Dispatch reserves quota and queues generation, then clears the pending receipt fields in the same transaction. Dispatch failures use the existing RabbitMQ retry and dead-letter queues. Pending receipts remain available for replay even after normal receipt retention.

The relay locks one due row using `FOR UPDATE SKIP LOCKED`. It publishes with mandatory routing and a publisher confirm, then records `publishedAt`. Failed sends leave the row pending with an attempt count, a safe error, and its next eligible time. A crash between confirmation and local commit can deliver twice. Monitor unpublished row ages, relay errors, worker health, and the ready/unacknowledged counts on `prism.*` queues. Multiple worker processes can share one database and broker.

The direct exchange `prism.jobs` routes persistent messages containing only `{"id":"…"}`. The job selects the durable quorum queue. Retry queues use TTL and at-least-once dead-lettering back to the job queue. Consumers confirm the transfer before acknowledging the original message. Final failures go to `prism.generate-review.dead` or `prism.index-repo.dead`. Duplicate dead letters are possible if a transfer succeeds and the consumer loses its connection. Errors recorded against jobs identify the failing operation without storing provider request headers or credentials.

Review stages use the existing status field. FETCHING persists metadata and diff. RETRIEVING persists the matched snippets. GENERATING persists the draft. POSTING rechecks the connection and live SHA, searches for the authenticated author's hidden job marker, then updates or creates the comment. DONE records the comment or inline review ID. A matching publication marker during POSTING recovers the receipt without writing again, even if the pull request has advanced. A confirmed GitHub deletion disconnects all accounts linked to that repository without requiring a webhook lookup. Historical POSTED rows still count as completed. Terminal failure or supersession refunds the reservation once. Disconnect preserves history, supersedes unfinished reviews and retires snapshots. A new request on a later connection may reserve the same revision if disconnect canceled and refunded it. Completed reviews still deduplicate across connections. Ordinary index messages carry the outbox intent ID so stale deliveries cannot fail a fresh activation. Cleanup remains available. Exhausted review balances defer ordinary indexing for an hour. Fresh builds also wait an hour when successful activations in the last hour exceed the account review limit (25 Free or 250 Pro). Only the last 251 activation times are retained. Disconnect cancellations reaching the plan’s account review limit within one hour pause new reservations until the rolling count falls. Temporary diff and retrieval data are cleared on terminal transitions.

Delivery is at least once. Row locks serialize duplicate stage execution; external work can repeat if a process dies before a checkpoint commits. Comment markers recover a remote write whose database commit was lost. Indexing retries upserts with stable vector IDs and records completion on the connection. Model or embedding calls interrupted before commit may incur repeated provider charges.

## Maintenance

Pause webhook and connect traffic before draining. Wait until unpublished outbox rows, main and retry queue depths and unacknowledged counts reach zero. Inspect and retain dead letters separately. SIGTERM cancels consumers, lets active jobs finish, flushes acknowledgements and closes AMQP. A hard stop returns unacknowledged deliveries to RabbitMQ. Give the process enough shutdown time for the longest index job. Broker loss triggers reconnect with backoff.

### Dead letters

Run `npm run queue:dlq -- list`, then `npm run queue:dlq -- show <id>` or `npm run queue:dlq -- replay <id>`. Use the **letter ID** printed by list. Each command first collects currently ready dead letters into the database inbox. It acknowledges a broker message only after persisting it under its correlation ID. A crash during collection can redeliver the message safely. When the broker exhausts the delivery limit, collection also marks the active target failed and refunds a review reservation once. List returns unreplayed letters; show includes target status and its safe error. Replayed letters remain available by ID.

Replay locks the letter, resets only a failed target, and rearms its outbox row in the same transaction. Repeating a successful replay for that letter is a no-op. A review replay requires the same active connection generation and reserves current quota again. Failure and supersession refund that reservation once. A deleted target or malformed letter cannot be replayed. Changing queue TTLs requires draining and recreating the affected retry queues because RabbitMQ checks declaration arguments.

### Retention and opt-in indexing

`QUEUE_RETENTION_DAYS` defaults to 14. The worker sweeps hourly for expired published outbox rows and GitHub delivery receipts. Pending outbox rows stay retryable. The review revision key continues deduplication after a receipt expires. The same cutoff on a review’s last update clears expired diff, description and retrieval context; stale active checkpoints restart at FETCHING with a fresh outbox intent. Each restart increments the persisted review counter. Once a stale review has used `QUEUE_RESTART_LIMIT` restarts (default 3), the sweep marks it FAILED with the reason and refunds its reservation once. A limit of zero disables automatic restarts. Completed review text, comment IDs, usage and Polar billing event ordering records are retained.

Existing connections can be indexed by an explicit backfill or a default-branch push. `npm run queue:backfill-index` (or `-- --dry-run`) lists eligible connections with a file-count estimate from the default branch’s recursive Git tree. Truncated trees are traversed by subtree. The preview lists paths excluded before blob downloads. Unavailable estimates are reported and skipped. `-- --apply` stores an index outbox intent per eligible connection. Already indexed, failed or scheduled connections are skipped. New connections still enqueue indexing in the connection transaction. See [the cutover instructions](migrations.md).

### Review routing and costs

Apply the Prisma migrations before deploying the web and worker images. Migration 202612260005 archives the bootstrap Test table as LegacyTestArchive, keeps the snapshot timestamp default, and adds cascading snippet updates. It also restores Free credits for completed Legacy reviews with metering version 1, zero generation calls and explicit empty coverage. The published record and provider usage remain available. Migration 202612260006 releases connections previously marked deleted by a GitHub repository event. It retains reviews and costs, refunds unfinished reservations and leaves ordinary provider errors alone. Free reservations use Legacy. Active Pro reservations use Graph. A plan change leaves existing reservations alone. A manual dead-letter replay after a refund makes a new reservation against the current plan. REVIEW_PIPELINE only selects the fallback for old unassigned queued jobs. Existing checkpoints continue on their original engine.

Graph calls at most two specialists at once per review. Each missing specialist can retry once for invalid output or a transient failure within the remaining budget. A provider wait beyond the local retry window skips the immediate retry. If every specialist fails, the queue retries the analysis stage. Otherwise the brief reports any unavailable specialists.

Metering version 1 records review generation and query embeddings. The USD estimate uses [Gemini standard list prices](https://ai.google.dev/gemini-api/docs/pricing), including cached reads and thinking tokens. Generation prices double on January 1, 2027 UTC. Update the rate schedule in src/modules/ai/lib/review-meter.ts if pricing changes. Query embeddings use provider usage or a same-model token count. A missing count increments unknownUsageCalls and contributes no guessed cost. Historical rows without a version have incomplete metering.

The following read-only report groups reservations by the pipeline that performed the work. Totals include failed attempts and retries, even if the review quota was refunded. A manual replay archives the failed reservation and starts fresh counters. Automatic retries share the current reservation’s budget. Unknown calls, worker crashes before commit, actual account discounts, index creation and hosting can cause differences from invoices.

```sql
SELECT pipeline, status, count(*) AS reviews,
       sum("generationCalls") AS generations, sum("embeddingCalls") AS embeddings,
       sum("unknownUsageCalls") AS unmetered_calls,
       sum("estimatedCostUsd") AS known_usd,
       avg("estimatedCostUsd") FILTER (WHERE "unknownUsageCalls" = 0) AS avg_fully_metered_usd
FROM (
  SELECT pipeline, status::text, "generationCalls", "embeddingCalls", "unknownUsageCalls", "estimatedCostUsd", "meteringVersion" FROM review
  UNION ALL
  SELECT pipeline, 'FAILED', "generationCalls", "embeddingCalls", "unknownUsageCalls", "estimatedCostUsd", "meteringVersion" FROM "ReviewUsageArchive"
) AS reservations
WHERE "meteringVersion" = 1
GROUP BY pipeline, status
ORDER BY pipeline, status;
```
