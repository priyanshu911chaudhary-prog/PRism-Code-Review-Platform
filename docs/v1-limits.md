# PRism V1 limits

**Start with a small source repository and a focused PR.** A connection can succeed even when some files are skipped. A completed review can cover only part of a change. Check the brief and review omitted code manually.

## Repository size

There is no tested maximum repository size in MB. Git history, images and vendored dependencies can dominate the size on disk. Eligible source files, their chunk count and provider throughput drive indexing work.

- PRism indexes the default branch on connection. A default-branch push, including a merge that updates that branch, schedules a refresh for connected repositories without an outstanding index error. A closed PR alone does not guarantee a refresh.
- The default file ceiling is **262,144 bytes (256 KiB)**. Larger files are skipped. `INDEX_MAX_FILE_BYTES` accepts up to 4 MiB. Raising it increases work and does not expand the PR review budget.
- [Source filters](../src/modules/ai/lib/index-source.ts) restrict file types and exclude paths such as generated output, dependencies and private configuration. Eligible text is split into chunks of up to 2,400 characters with 160 characters of overlap within a windowed section. Vector writes use batches of up to 16.
- [Index progress](../src/modules/ai/lib/index-lifetime.ts) can switch to processing without a total after 50,000 eligible entries or 15 seconds of counting. Neither threshold rejects the repository. Long jobs can yield between files after about a minute and resume from checkpoints.
- If the index needs attention, check the worker’s failure reason, GitHub access, provider quotas and queue health before retrying. A failed index alone cannot identify a size limit. A review can proceed with the diff alone when no usable index is available.

**Local measurement at `1abcf5b`.** The snapshot builder finished on the tracked `src/` tree. Of 145 files, 142 passed the file filter, totaling 448,529 bytes and producing 493 unique vector IDs. A boundary check accepted a 262,144-byte TypeScript entry and rejected 262,145 bytes. The test used a disposable migrated PostgreSQL database, local file reads, stub embeddings and an in-memory vector store. It measures the indexing path without GitHub or Pinecone latency. Production throughput and a safe monorepo ceiling remain unknown.

## Pull request size

### Free · Legacy

[Legacy](../src/modules/ai/lib/single-prompt.ts) uses a single generation request per attempt. Validation scans the diff first. Inputs longer than 200,000 JavaScript UTF-16 code units are withheld and a nonempty withheld diff fails validation. Up to the first **100,000 units** of accepted text reach the prompt, along with up to three repository excerpts of 512 units each.

The local evidence test used text lengths of 0, 1, 99,999, 100,000, 100,001, 199,999, 200,000 and 200,001 units. Inputs through 100,000 retained their full length. The next three were trimmed to 100,000. The last failed validation. The same test confirmed the three-excerpt limit with four long context strings. These checks stopped before generation.

“Diff supplied” means the prompt contained diff text. The brief can compare diff section counts with GitHub’s changed-file count. It cannot establish that the model inspected every line. Missing coverage on an older review means the measurement is unavailable.

### Pro · Graph

[Graph](../src/modules/ai/graph/review.ts) prioritizes changed sections and selects up to **16 files and 48 hunks** by default. A hunk is one changed region of a file. Each excerpt has a 4,000-character ceiling. Deleted-only sections have no added line for an inline finding.

The [worker](../src/worker/review-graph.ts) allocates up to 80% of the default 32,000-token budget to analysis, subject to remaining capacity. Five specialist roles share it. Prompt overhead, context, file names, line length and output space all matter. Added lines get priority. Findings must reference submitted additions and pass validation, including a confidence threshold of 0.8. The default finding cap is 12. These are selection limits, never a guarantee of complete coverage.

### What fit in the local Graph test?

| Changed files | Added lines | Files represented in analysis | Added lines supplied | Limiting stage                   |
| ------------: | ----------: | ----------------------------: | -------------------: | -------------------------------- |
|             1 |          10 |                             1 |                   10 | None                             |
|             5 |         100 |                             5 |                   73 | Prompt budget                    |
|            16 |          80 |                            16 |                   75 | Prompt budget                    |
|            17 |          85 |                            16 |                   75 | File selection and prompt budget |
|            40 |       4,000 |                            16 |                   75 | File selection and prompt budget |

The probe ran the real classifier and evidence packing at `1abcf5b` with one additions-only hunk per TypeScript file, evenly distributed lines like `export const value0 = 0;`, title “Example”, empty description and no retrieved context. Analysis had 25,600 budget units. All five simulated specialists returned empty findings. Counts represent unique submitted additions across hunks, independent of how many specialists saw them. **75 lines is specific to this input.** These results measure evidence selection, not model accuracy. Split broad refactors, generated changes and unrelated features into separate PRs.

## Plan and budget

| Plan | Active slots | Per repository | Account-wide | Reset               |
| ---- | -----------: | -------------: | -----------: | ------------------- |
| Free |            5 |              5 |           25 | Lifetime            |
| Pro  |           10 |             25 |          250 | Polar billing cycle |

The [reservation](../src/modules/ai/lib/jobs.ts) sets the engine for retries. Private, manual and automatic reviews share capacity. Disconnecting frees a slot, keeps history and preserves usage. Rotating repositories cannot reset the account total. Downgrading resumes the prior Free balance.

### Short-term request limits

Manual and private requests share a burst of three per account and refill at six per minute. A rate-limited request returns a retry delay before reserving a review. Wait for that delay before trying again. A used-up plan allowance follows the reset rules above.

These [limits](deployment.md#single-process-rate-limiting) apply per web process. A restart clears the in-memory counters. Multiple instances would each maintain independent counters. Review usage stays in PostgreSQL.

### Operating costs

**The V1 target is $0 out of pocket.** The demo needs no paid model calls. Live hosting, storage, snapshots, transfer, embedding, generation, vector storage, email and billing can incur charges. A review quota cannot enforce a dollar ceiling. Check credits, provider limits and spend alerts before enabling live work. Use the [metering query](queue.md#review-routing-and-costs) for review estimates. Missing usage is unknown, and review estimates exclude background indexing and infrastructure. Compare estimates with provider bills.
