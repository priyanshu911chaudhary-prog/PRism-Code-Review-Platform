# Production deployment

PRism needs a public Next.js web service and a continuously running private worker. The lowest-cost AWS setup in the prepared Free Plan package uses one ARM64 EC2 host with Docker Compose, PostgreSQL, RabbitMQ, Caddy, the web service, and the worker. This is a single-host setup with no high availability. A managed ECS, RDS, and Amazon MQ design is described below for a later scale-up.

## Single-host AWS setup

The prepared setup targets a Linux ARM64 `t4g.small` with 2 GiB RAM, an encrypted gp3 volume, and the domain `pr1sm.tech`. Confirm current instance eligibility and credit balance in AWS Billing before creating resources. The Free plan ends when credits are exhausted or after six months, whichever comes first. Gemini, Pinecone, Polar, SMTP, backups, and traffic can incur separate costs.

The tested Compose limits total 2 GiB across containers: PostgreSQL 256 MiB, RabbitMQ 576 MiB, web 416 MiB, worker 640 MiB, and Caddy 160 MiB. These limits do not reserve memory for Linux or Docker. The smoke test used ARM64 emulation, so measure memory and CPU on the actual instance before opening access. It used a small private draft with the legacy review pipeline. Larger repositories, concurrent reviews, billing, SMTP, public DNS, and TLS remain to be verified on staging.

Pro allows 10 active connections, 25 reviews per repository and 250 total each Polar billing period. Free allows 5 active connections, 5 reviews per repository and 25 total over the account lifetime. Disconnecting preserves review history and charges. Follow the repository history rollout in docs/migrations.md before deploying this migration. These are server-enforced limits for both Polar sandbox and production subscriptions; sandbox checkout cannot grant unbounded Gemini or embedding usage. Review input is also bounded by the server-side `REVIEW_MAX_FILES`, `REVIEW_MAX_FINDINGS`, and `REVIEW_MAX_TOKENS` settings. Keep provider credentials only in the server/worker runtime environment, never in `NEXT_PUBLIC_*` variables or client code, and set provider-side usage alerts and limits where available. Repository and review caps limit per-account usage; they do not guarantee zero provider charges or stop usage spread across multiple accounts.

Build both images from one release commit with the web origin set at build time. The workflow in `.github/workflows/arm64-images.yml` builds downloadable ARM64 images for manual runs. On the host, restrict inbound traffic to ports 80 and 443, keep PostgreSQL, RabbitMQ, Next.js, and worker health private, and use Systems Manager or SSH limited to your address. Put runtime secrets in a root-readable file and back up PostgreSQL outside the instance.

For first launch, follow the package README’s steps to configure `compose.env` and `runtime.env`, point the apex DNS record at the host, apply migrations, and start the services. Verify GitHub OAuth callback, signed GitHub webhook delivery, Polar webhook, SMTP delivery, worker health, indexing, and both public and private review flows. Preserve the previous images and a tested database backup for recovery.

## Single-process rate limiting

`RATE_LIMIT_MODE=local` is the default. The Next.js web process maintains up to 8,192 short-lived token buckets in memory. Each bucket starts full, refills continuously and disappears after it refills and the next cleanup runs. At capacity, requests needing a new bucket receive a retry delay. Existing buckets keep their limits. Set `RATE_LIMIT_MODE=off` and restart the web process to disable these action limits.

The [policies](../src/lib/rate-limit.ts) use the signed-in account ID. The burst column is the number available immediately after an idle period. The refill column shows the sustained rate. The same policies apply to Free and Pro.

| Action                                                                                           |                  Refill per minute |                              Burst |
| ------------------------------------------------------------------------------------------------ | ---------------------------------: | ---------------------------------: |
| Dashboard activity                                                                               |                                 30 |                                  8 |
| GitHub repository list                                                                           |                                 30 |                                 10 |
| Review history, detail, skips, request options, readiness, settings reads and subscription reads |                      120 per group |                                 30 |
| Manual and private review requests combined                                                      |                                  6 |                                  3 |
| Connect repository                                                                               |                                  5 |                                  3 |
| Retry indexing                                                                                   | 6 per account and 2 per repository | 3 per account and 1 per repository |
| Profile edits and repository review controls                                                     |                            15 each |                                  5 |
| Disconnect one or all repositories combined                                                      |                                  5 |                                  2 |
| Subscription refresh                                                                             |                                 10 |                                  3 |
| Cancel subscription                                                                              |                                  3 |                                  2 |

A limited Server Action returns `status: "rate-limited"` and `retryAfterSeconds`. Rejected review requests do not call GitHub or reserve credits. Accepted attempts spend a request token even if the provider later fails. PostgreSQL retains subscription allowances across restarts. Better Auth handles sign-in separately. Signed GitHub and Polar deliveries and worker retries do not spend these tokens.

Counters reset on restart and are independent across processes. This design assumes one web process. It does not limit all HTTP traffic or protect the edge against a flood. Revisit enforcement before scaling out.

## Production services and growth path

| Service             | Production configuration                                                                                                                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web                 | Set `NEXT_PUBLIC_APP_BASE_URL` to the final HTTPS origin at build and runtime. Set `NEXT_PUBLIC_DEMO_MODE=false`. Forward the original host and scheme through the proxy and preserve streaming.                |
| Worker              | Keep it private and continuously running. Set `RABBITMQ_URL`, monitor `GET /health` on `WORKER_HEALTH_PORT`, and allow the configured graceful stop period.                                                     |
| PostgreSQL          | Back it up and verify restore. Restrict connections to the web, worker, and migration runner.                                                                                                                   |
| RabbitMQ            | Use RabbitMQ 4.x, verify quorum queues, publisher confirms and dead-letter behavior, and keep management private.                                                                                               |
| GitHub              | Use a production OAuth app with callback `https://pr1sm.tech/api/auth/callback/github`. GitHub sends signed JSON to `/api/webhooks/github`. The connecting account needs repository and hook-management access. |
| Gemini and Pinecone | Use production credentials, separate staging resources, monitor spend and quota, and verify the generation and embedding models. Pinecone needs a dense cosine index with 3,072 dimensions.                     |
| Polar and SMTP      | Configure the production Polar product and `/api/polar/webhooks` events. Use authenticated SMTP with a verified sender. Test checkout return and email confirmation.                                            |

For a higher availability design, run web and worker separately on ECS, put HTTPS behind an Application Load Balancer, use RDS PostgreSQL and Amazon MQ, and store secrets in Secrets Manager. This costs more and needs independent sizing and compatibility checks.

Use [.env.example](../.env.example) as the variable inventory. Keep staging and production databases, OAuth apps, webhook secrets, and provider billing settings separate. Provider references include [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting), [RabbitMQ quorum queues](https://www.rabbitmq.com/docs/quorum-queues), [Amazon MQ compatibility](https://docs.aws.amazon.com/amazon-mq/latest/developer-guide/rabbitmq-4.html), [Better Auth GitHub setup](https://better-auth.com/docs/authentication/github), and [Polar webhooks](https://polar.sh/docs/integrate/webhooks).

## Staging release checklist

1. Confirm CI passes for the release commit and deploy that same commit and image pair to staging.
2. Verify sign-in, GitHub webhook signatures, repository authorization, and worker health.
3. Index a small repository and run a public review. Verify status, reviewer brief, coverage, exact GitHub link, and expected GitHub publication.
4. Run a private review on a draft. Verify brief, coverage, and findings appear in PRism and no review or comment is created on GitHub.
5. Push a second revision and verify finding follow-up statuses. Check repository pause and draft-skip controls.
6. Test checkout return, Polar webhook delivery, and email confirmation in their test environments.
7. Check memory, disk, logs, queue age, retries, dead letters, and provider usage. Take a database backup and verify a restore before public launch.

## Release and recovery

Back up PostgreSQL before migrations. Apply each migration once using the release worker image and runtime configuration, then verify `prisma migrate status`. For a Docker host, run `docker compose --env-file compose.env run --rm --no-deps worker ./node_modules/.bin/prisma migrate deploy`. Start worker and web, then verify health and the staging checklist.

Watch unpublished outbox age, ready and unacknowledged queue counts, dead letters, generation failures, database connections and storage, and provider spend. Set `REVIEW_DISABLED=true` to stop new review intake. Keep old images and a matching backup. Prefer a compatible forward fix when the database contains writes from a newer release.
