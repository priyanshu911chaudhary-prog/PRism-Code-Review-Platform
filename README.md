<div align="center">
  <img src="src/app/apple-icon.png" width="76" alt="">
  <h1>PRism</h1>
  <strong>Code review that sees beyond the diff.</strong>
  <p>Get feedback privately before you publish, or bring the review straight to GitHub.</p>
  <a href="docs/README.md"><strong>Explore the product tour</strong></a> ·
  <a href="docs/media/PRism-showcase.mp4">Earlier video demo</a> ·
  <a href="DEMO.md">Run locally</a> ·
  <a href="docs/v1-limits.md">V1 limits</a>
</div>

[![PRism reviewing a checkout retry change](docs/images/hero.png)](docs/README.md)

## From a pull request to a decision

A checkout change introduces a retry limit. A reviewer spots that `retries || 3` silently replaces a deliberate zero. The author can check the suggested change, `retries ?? 3`, against the intended behavior. That’s the kind of small, consequential decision PRism brings into the review.

1. **Connect a GitHub repository.** PRism indexes eligible source files from the default branch. Pause automatic reviews or skip drafts per repository.
2. **Choose who sees the feedback.** Request a private review of your own PR in the dashboard, or publish a review on GitHub. PRism checks the revision before posting.
3. **Follow the next push.** Compare completed reviews in the same mode. Findings are marked **New**, **Still present**, or **Needs another look**. Check coverage before treating a missing finding as resolved.

[![Review activity and the contribution calendar in the seeded workspace](docs/images/overview.png)](public/dashboard-tour/overview-light.png)

## Find the review behind a change

Search **Reviews** by title, repository or PR number. In the [local demo](DEMO.md), search for `142` and open the webhook review. The first finding shows how two deliveries can both pass a duplicate check. The second points to repeated work inside a loop. The **Review scope** panel tells you whether coverage was recorded.

![Two findings with severity, location and suggested changes on PR 142](docs/images/brief.png)

[Browse review history](docs/images/history.png) · [See the light dashboard](public/dashboard-tour/overview-light.png) · [Explore mobile screens](docs/README.md#on-a-phone)

## One pull request, two ways to review

| Plan | Review engine                                  | Connected at once | Reviews per repository |         Account total |
| ---- | ---------------------------------------------- | ----------------: | ---------------------: | --------------------: |
| Free | Legacy · one generation request per attempt    |                 5 |             5 lifetime |           25 lifetime |
| Pro  | Graph · five specialist roles with line checks |                10 |           25 per cycle | 250 per billing cycle |

Private and public reviews share these limits. Pending reviews reserve capacity. Disconnecting frees a slot and retires the index. The account keeps its review history and usage across repository renames and reconnects. When Pro ends, the previous Free balance resumes.

![The same checkout change compared in Legacy and Graph](docs/images/comparison.png)

**Start with small, focused changes.** V1 indexes eligible files up to 256 KiB each by default. Legacy uses up to 100,000 diff text units. Graph selects up to 16 files and 48 changed sections by default, then fits evidence into a shared budget. Even a five-file change can receive partial coverage. [See the measurements and cost caveats](docs/v1-limits.md).

## Try the workspace locally

Use Node.js 24 and a **disposable** PostgreSQL database. Copy `.env.example` to a new `.env`, point `DATABASE_URL` at that database and set both `NEXT_PUBLIC_DEMO_MODE=true` and `REVIEW_DISABLED=true`. Keep the example provider values and leave the worker off.

```sh
npm ci
npx prisma migrate deploy
npm run seed:demo
npm run dev
```

Open [localhost:3000/login](http://localhost:3000/login) and select **Sign in with Demo Account**. The [walkthrough](DEMO.md) uses seeded reviews and simulated contribution activity. The screenshots and silent reel were captured in this mode. Live GitHub posting, payments and model calls are outside the demo.

## How it runs

Next.js handles dashboard actions and webhooks. PostgreSQL stores revision checks, usage reservations and pending work together. A relay delivers jobs to RabbitMQ. A separate Node.js worker retrieves repository context from Pinecone, runs Gemini through Legacy or LangGraph, and saves the result before publishing.

The web process [rate-limits dashboard actions](docs/deployment.md#single-process-rate-limiting) in memory. PostgreSQL tracks plan usage across restarts.

- [Architecture](docs/architecture.md) · [Pipeline experiments](docs/ai-pipeline.md) · [Evaluation fixtures](evals/README.md)
- [Release checks](docs/release-checks.md) · [CI runs](https://github.com/priyanshu911chaudhary-prog/PRism-Code-Review-Platform/actions) · [ARM64 deployment](docs/deployment.md)
- [Migrations](docs/migrations.md) · [Queue recovery and costs](docs/queue.md) · [Security review](docs/security-audit.md)
