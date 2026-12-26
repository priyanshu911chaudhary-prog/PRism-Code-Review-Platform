import { afterAll, beforeAll, vi, it, expect } from "vitest";
import {
  startDatabase,
  createUser,
  createRepository,
} from "./helpers/postgres";
import { reserveReviewOutcome, finishUnposted } from "@/modules/ai/lib/jobs";
import { processReview } from "@/worker/review-graph";
import { publishReview } from "@/modules/ai/lib/publish";
import { replayLetter, storeLetter } from "@/lib/queue/dead-letters";
import { reviewBalances } from "@/modules/payment/lib/usage";
import { coverageSchema } from "@/modules/review/lib/coverage";

vi.mock("server-only", () => ({}));
let database: Awaited<ReturnType<typeof startDatabase>>;
const unused = { index: vi.fn(), cleanup: vi.fn(), comments: vi.fn() };
beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => database?.stop());
async function setup(pro = true, priv = true) {
  const db = database.db;
  let user = await createUser(db);
  if (pro)
    user = await db.user.update({
      where: { id: user.id },
      data: { subscriptionTier: "PRO", billingPeriodStart: new Date(1) },
    });
  const repo = await createRepository(db, user.id);
  const { review } = await db.$transaction((tx) =>
    reserveReviewOutcome(tx, repo.id, 1, "s", user.id, priv),
  );
  if (!review) throw Error("Reservation failed");
  return { user, db, repo, id: review.id };
}
it("reviews later files when the first line is too long", async () => {
  const { db, user, id } = await setup();
  const diff =
    "+++ b/strings.ts\n@@ -0,0 +1 @@\n+export const label = '" +
    "x".repeat(3500) +
    "';\n+++ b/math.ts\n@@ -0,0 +1 @@\n+export const n=5/0;";
  const model = vi.fn(async () => ({ text: "[]", input: 25, output: 3 }));
  await processReview(
    db,
    {
      ...unused,
      fetch: async () => ({ headSha: "s", title: "t", description: "", diff }),
      search: async () => ({ context: null, tokens: 0, capped: false }),
      model,
    },
    id,
  );
  const row = await db.review.findUniqueOrThrow({ where: { id } });
  expect(row.status).toBe("DONE");
  expect(row.coverage).toMatchObject({ evidenceFiles: ["math.ts"] });
  expect((await reviewBalances(db, user)).account.current).toBe(1);
  expect(model.mock.calls.length).toBeGreaterThan(0);
});
it("keeps legacy spending attributed to legacy when replayed under Pro", async () => {
  const { db, user, id } = await setup(false);
  await db.review.update({
    where: { id },
    data: { inputTokens: 34000, estimatedCostUsd: 0.0255, generationCalls: 1 },
  });
  await finishUnposted(db, id, "FAILED");
  await storeLetter(db, {
    id: "event",
    job: "generate-private-review",
    targetId: id,
    attempt: 3,
  });
  await db.user.update({
    where: { id: user.id },
    data: { subscriptionTier: "PRO", billingPeriodStart: new Date(1) },
  });
  await replayLetter(db, "event");
  expect(await replayLetter(db, "event")).toBe("Already replayed");
  const row = await db.review.findUniqueOrThrow({ where: { id } });
  const model = vi.fn(async () => ({ text: "[]", input: 25, output: 3 }));
  expect(row).toMatchObject({
    pipeline: "graph",
    inputTokens: 0,
    estimatedCostUsd: 0,
  });
  expect(
    await db.reviewUsageArchive.findMany({ where: { reviewId: id } }),
  ).toMatchObject([
    { pipeline: "legacy", inputTokens: 34000, estimatedCostUsd: 0.0255 },
  ]);
  await processReview(
    db,
    {
      ...unused,
      fetch: async () => ({
        headSha: "s",
        title: "t",
        description: "",
        diff: "+++ b/math.ts\n@@ -0,0 +1 @@\n+export const n=5/0;",
      }),
      search: async () => ({ context: null, tokens: 0, capped: false }),
      model,
    },
    id,
  );
  expect(model).toHaveBeenCalled();
});
it("recovers remote inline review after replay with no findings", async () => {
  const { db, id } = await setup(true, false);
  await db.review.update({ where: { id }, data: { status: "POSTING" } });
  const create = vi.fn(async () => ({ id: 42 }));
  await publishReview(
    db,
    id,
    "title",
    "brief",
    {
      findInline: async () => ({ id: 3 }),
      find: async () => null,
      create,
      update: vi.fn(),
      head: async () => "s",
    },
    [],
  );
  expect(create).not.toHaveBeenCalled();
  expect(await db.review.findUniqueOrThrow({ where: { id } })).toMatchObject({
    status: "DONE",
    githubReviewId: BigInt(3),
    githubCommentId: null,
  });
});
it("reviews ordinary Next.js App Router paths", async () => {
  const { db, id } = await setup();
  const diff = [
    "src/app/(auth)/login/page.tsx",
    "src/app/dashboard/reviews/[reviewId]/page.tsx",
  ]
    .map(
      (f) =>
        "diff --git a/" +
        f +
        " b/" +
        f +
        "\n--- a/" +
        f +
        "\n+++ b/" +
        f +
        "\n@@ -0,0 +1 @@\n+export const value=1;",
    )
    .join("\n");
  const model = vi.fn(async () => ({ text: "[]", input: 10, output: 5 }));
  await processReview(
    db,
    {
      ...unused,
      fetch: async () => ({ headSha: "s", title: "t", description: "", diff }),
      search: async () => ({ context: null, tokens: 0, capped: false }),
      model,
    },
    id,
  );
  const row = await db.review.findUniqueOrThrow({ where: { id } });
  expect(row.status).toBe("DONE");
  expect(coverageSchema.parse(row.coverage)).toMatchObject({
    filesWithEvidence: 2,
    evidenceFiles: expect.arrayContaining([
      "src/app/(auth)/login/page.tsx",
      "src/app/dashboard/reviews/[reviewId]/page.tsx",
    ]),
  });
  expect(model).toHaveBeenCalled();
});

it("refunds an entirely oversized diff once and never publishes it", async () => {
  const { db, user, id } = await setup(true, false);
  const api = {
    ...unused,
    fetch: async () => ({
      headSha: "s",
      title: "t",
      description: "",
      diff: "+++ b/app.ts\n@@ -0,0 +1 @@\n+" + "x".repeat(3500),
    }),
    search: async () => ({ context: null, tokens: 0, capped: false }),
    model: vi.fn(),
  };
  await processReview(db, api, id);
  await processReview(db, api, id);
  expect(api.model).not.toHaveBeenCalled();
  expect(api.comments).not.toHaveBeenCalled();
  expect(await db.review.findUniqueOrThrow({ where: { id } })).toMatchObject({
    status: "FAILED",
    quotaRefunded: true,
  });
  expect((await reviewBalances(db, user)).account.current).toBe(0);
});
