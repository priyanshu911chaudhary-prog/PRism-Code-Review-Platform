# V1 release checks

**Earlier GitHub baseline** · [1abcf5b](https://github.com/priyanshu911chaudhary-prog/PRism-Code-Review-Platform/commit/1abcf5bd2d248542bd1478be690ba67f45cea67b) · [CI](https://github.com/priyanshu911chaudhary-prog/PRism-Code-Review-Platform/actions/runs/51962341102) · [ARM64 images](https://github.com/priyanshu911chaudhary-prog/PRism-Code-Review-Platform/actions/runs/51962342163)

## Current local checks

The working tree includes a redesigned workspace, review search and per-process rate limiting. The GitHub runs above cover the earlier commit. Rerun CI and both ARM64 image builds on the exact revision selected for release.

| Check            | Local result                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Application      | ESLint, Next.js route generation, TypeScript and the production build passed.                                                                                             |
| Automated tests  | 153 passed across 50 suites with no skips. Integration tests used disposable migrated PostgreSQL databases.                                                               |
| Polar replay     | The suite runs both a sanitized sandbox trial activation and a separate synthetic check that a second customer stays on Free.                                             |
| Dependencies     | Both the complete npm audit and the production-only audit reported zero vulnerabilities for this lockfile.                                                                |
| ARM64 images     | Local builds of the web and worker images reported `linux/arm64`. The exported archive contained the image manifest.                                                      |
| Seeded workspace | Captured desktop and phone views, both review formats and five dashboard screens in both themes. The dashboard wave stays clear of the greeting in the desktop samples.   |
| Landing tour     | Checked all five selections and enlarged views in dark and light mode. All ten images decoded at 1440 × 1050. The page fit a 390 px viewport without horizontal overflow. |

The [product tour](README.md) uses a [seeded account](../DEMO.md) with new reviews disabled. These checks leave live provider behavior, backup recovery, concurrent load and cross-browser coverage open.

## Earlier baseline evidence

The earlier walkthrough covered session expiry, repository controls, profile edits, history filters, paging and logout. The [indexing and PR size probes](v1-limits.md) used simulated providers. Repeat those checks if indexing or review budgets change.

Both baseline images built as `linux/arm64`. With external networking off, the worker loaded its handlers and providers. The standalone web image served the login page, a stylesheet and the favicon, omitted the demo sign-in and redirected an unauthenticated dashboard request through the streamed response. The image check used emulation and placeholder settings.

## Repeat the automated checks

Use a clean checkout, Node.js 24, Docker with Linux containers and a fresh copy of `.env.example` as `.env`. Leave production credentials out. Docker must be available to the integration tests. The build needs network access for the Outfit font.

```sh
npm ci
npm audit
npm audit --omit=dev
npm run lint
npm run typecheck
npm test
npm run build
```

On a resource-constrained host, finish the integration tests before building the emulated ARM64 images. Repeat the [demo tour](README.md) in a separate disposable database.

The [required Polar fixture](../tests/fixtures/polar/subscription-active.json) comes from a sandbox `subscription.active` delivery during a trial. It uses replacement identifiers, contact details and amounts, shifted timestamps and empty metadata. The [test harness](../tests/helpers/polar.ts) signs the sanitized body with a local test secret and replays it against the webhook handler. This checks entitlement handling offline. Live delivery and payment processing still require separate checks.

The [loader](../tests/helpers/polar-captures.ts) also accepts additional approved sandbox JSON files in `src/__fixtures__/polar/`. Git and Docker ignore that directory. Keep raw customer payloads out of the repository.

The package overrides keep Prisma 7 on a patched MySQL driver and Tailwind Typography on a patched version of its selector parser. Review those pins when upgrading the parent packages.

## Before opening access

- [ ] Verify the AWS account, region, host, database and migration status. Check the backup and reset records first. If the reset already happened, verify the restore evidence and skip the reset. Never repeat a reset based on an old checklist.
- [ ] Only for a pending, explicitly approved reset, confirm the data still matches the approved scope. Pause writes and drain in-flight jobs. Back up production off the host with access controls, record a checksum and restore to a separate database. Compare row counts and migration history. Keep the original until verification passes.
- [ ] Account for existing GitHub hooks, pending queue messages, Pinecone namespaces and Polar subscriptions. A PostgreSQL reset leaves those systems intact. Resolve stale references before restarting the worker.
- [ ] For a fresh deployment, apply [migrations](migrations.md) on the fresh database at deployment. Verify empty account and review tables. Keep the backup and previous image pair for rollback.
- [ ] Confirm that web and worker images match the same revision and architecture. Check public URL, HTTPS, OAuth callback, SMTP delivery and webhook delivery. Keep demo mode off.
- [ ] Use a controlled GitHub repository. Connect, index, open a draft, request a private review and confirm no GitHub post. Mark it ready, check one public review on the correct commit, redeliver the event and verify no double charge. Merge and verify the default branch snapshot advances.
- [ ] Exercise Free and Pro with sandbox billing. Check renewal, cancellation, duplicate events, disconnect and reconnect. Compare metered usage with provider records. Confirm Free usage survives and Pro resets at the billing boundary.
- [ ] Check worker recovery, queue depth, peak memory, disk, provider quotas and response times with representative concurrent jobs on the target ARM64 host. Verify cost alerts and rollback before increasing traffic.

Use the [deployment guide](deployment.md) and [queue recovery procedures](queue.md) for the operational steps.
