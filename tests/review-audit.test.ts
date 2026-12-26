import { readFileSync, readdirSync } from "node:fs";
import { Client } from "pg";
import { dispatchReview } from "@/modules/github/lib/dispatch-review";
import { dashboardMetrics } from "@/modules/dashboard/lib/metrics";
import { vi, afterAll, beforeAll, it, expect } from "vitest";
import {
  createUser,
  createRepository,
  startDatabase,
} from "./helpers/postgres";
import { reviewBalances } from "@/modules/payment/lib/usage";
import { reserveReviewOutcome } from "@/modules/ai/lib/jobs";
import { connect, disconnect } from "@/modules/repository/lib/connections";
import { processLegacyReview } from "@/worker/legacy-review";
import { processReview } from "@/worker/review-graph";
import { baseline } from "@/modules/ai/lib/single-prompt";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai", () => ({ google: vi.fn() }));
vi.mock("@/modules/ai/lib/rag", () => ({ retrieveContext: vi.fn() }));
let database: Awaited<ReturnType<typeof startDatabase>>;
beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => database?.stop());
async function start(pro = false, privateReview = true) {
  const db = database.db;
  let user = await createUser(db);
  if (pro)
    user = await db.user.update({
      where: { id: user.id },
      data: { subscriptionTier: "PRO", billingPeriodStart: new Date(1) },
    });
  const repo = await createRepository(db, user.id);
  const { review } = await db.$transaction((tx) =>
    reserveReviewOutcome(tx, repo.id, 1, "sha", user.id, privateReview),
  );
  if (!review) throw Error("admission");
  return { db, user, id: review.id };
}
const providers = (diff: string) => ({
  index: vi.fn(),
  cleanup: vi.fn(),
  comments: vi.fn(),
  fetch: async () => ({
    title: "Review",
    description: "",
    headSha: "sha",
    diff,
  }),
  search: async () => ({ tokens: 0, context: null, capped: false }),
  model: vi.fn(async () => ({ text: "[]", input: 10, output: 1 })),
});
it.each([
  ["", true],
  ["   ", false],
  ["<!-- no changes -->\n", false],
] as const)(
  "returns Free lifetime credit for unusable diff %j",
  async (diff, privateReview) => {
    const { db, user, id } = await start(false, privateReview);
    const api = providers(diff);
    await processLegacyReview(db, api, baseline(db), id);
    await processLegacyReview(db, api, baseline(db), id);
    expect(api.comments).not.toHaveBeenCalled();
    const row = await db.review.findUniqueOrThrow({ where: { id } });
    const quota = (await reviewBalances(db, user)).account;
    expect(row).toMatchObject({
      status: "FAILED",
      generationCalls: 0,
      quotaRefunded: true,
    });
    expect(quota.pending).toBe(0);
    expect(quota.current).toBe(0);
  },
);
it("allows a fresh request for an interrupted revision on reconnect", async () => {
  const db = database.db,
    user = await createUser(db);
  const activate = () =>
    connect(db, user.id, "org", "repo", 4233, {
      repository: async () => ({
        id: 4233,
        name: "repo",
        owner: { login: "org" },
        html_url: "https://github.com/org/repo",
      }),
      hook: async () => 123,
    });
  const first = await activate();
  const request = (generation: number) =>
    db.$transaction((tx) =>
      reserveReviewOutcome(tx, first.id, 1, "sha", user.id, true, generation),
    );
  const original = await request(first.generation);
  await disconnect(db, user.id, first.id, async () => {});
  const second = await activate();
  const attempts = await Promise.all([
    request(second.generation),
    request(second.generation),
  ]);
  expect(attempts.map((a) => a.status).sort()).toEqual(["existing", "queued"]);
  const next = attempts[0].review!;
  expect(next.id).not.toBe(original.review!.id);
  expect(next.generation).toBe(second.generation);
  expect(attempts[1].review?.id).toBe(next.id);
  expect(
    await db.review.findUniqueOrThrow({ where: { id: original.review!.id } }),
  ).toMatchObject({ status: "SUPERSEDED", quotaRefunded: true });
  expect((await reviewBalances(db, user)).account.current).toBe(1);
  await db.review.update({
    where: { id: next.id },
    data: { status: "DONE", review: "Completed" },
  });
  await disconnect(db, user.id, first.id, async () => {});
  const third = await activate();
  expect(await request(third.generation)).toMatchObject({
    status: "existing",
    review: { id: next.id },
  });
  expect((await reviewBalances(db, user)).account.current).toBe(1);
});
it("ignores pre-disconnect webhook deliveries and admits a new public review exactly once", async () => {
  const db = database.db,
    user = await createUser(db);
  const activate = () =>
    connect(db, user.id, "org", "public", 4245, {
      repository: async () => ({
        id: 4245,
        name: "public",
        owner: { login: "org" },
        html_url: "https://github.com/org/public",
      }),
      hook: async () => 321,
    });
  const first = await activate();
  await db.$transaction((tx) =>
    reserveReviewOutcome(tx, first.id, 1, "revision", user.id),
  );
  await disconnect(db, user.id, first.id, async () => {});
  const second = await activate();
  const delivery = async (id: string, receivedAt: Date) => {
    await db.githubDelivery.create({
      data: {
        id,
        githubId: 4245,
        headSha: "revision",
        prNumber: 1,
        receivedAt,
      },
    });
    await dispatchReview(db, id);
  };
  await delivery("stale", new Date(0));
  const where = { repositoryId: second.id, generation: second.generation };
  expect(await db.review.count({ where })).toBe(0);
  await delivery("fresh", second.connectedAt);
  await delivery("repeat", second.connectedAt);
  expect(await db.review.count({ where })).toBe(1);
  expect((await reviewBalances(db, user)).account.current).toBe(1);
});
it.each([80, 200])(
  "prioritizes added lines after %i deletions",
  async (length) => {
    const { db, id } = await start(true);
    const removed = Array.from(
      { length },
      (_, i) => "-const oldValue" + i + " = previousValue ?? 123;",
    ).join("\n");
    const added = Array.from(
      { length: 4 },
      (_, i) =>
        "+const result" +
        i +
        " = calculateDiscount(price, percentage, coupon, shippingFees, taxes, total);",
    ).join("\n");
    const api = providers(
      `+++ b/pricing.ts\n@@ -1,${length} +1,4 @@\n` + removed + "\n" + added,
    );
    await processReview(db, api, id);
    const row = await db.review.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("DONE");
    expect(row.coverage).toMatchObject({
      filesWithEvidence: 1,
      partialFiles: 1,
    });
    expect(api.model).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining("result3"),
      expect.any(Number),
    );
    expect(api.model).toHaveBeenCalled();
  },
);
it("shows nonzero contributions with a different intensity than empty days", async () => {
  const db = database.db,
    user = await createUser(db);
  const result = await dashboardMetrics(
    db,
    user.id,
    new Date("2026-06-10T00:00:00Z"),
    async () => ({
      totalContributions: 6,
      weeks: [
        {
          contributionDays: [0, 1, 2, 3].map((contributionCount, i) => ({
            date: "2026-06-0" + (i + 1),
            contributionCount,
          })),
        },
      ],
    }),
    async () => ({ total: 0, dates: [] }),
  );
  expect(result.contributions[0].level).toBe(0);
  expect(result.contributions.slice(1).every((day) => day.level > 0)).toBe(
    true,
  );
});
it("keeps the right-side file name when git adds a tab delimiter", async () => {
  const { db, id } = await start(true);
  const api = providers(
    "diff --git a/src/user name.ts b/src/user name.ts\n--- a/src/user name.ts\t\n+++ b/src/user name.ts\t\n@@ -1 +1 @@\n-const oldName = 1;\n+const newName = 2;\n",
  );
  await processReview(db, api, id);
  const row = await db.review.findUniqueOrThrow({ where: { id } });
  expect(row.coverage).toMatchObject({ evidenceFiles: ["src/user name.ts"] });
  expect(api.model).toHaveBeenCalled();
});

it("upgrades populated history, preserves the archive and refunds only confirmed empty Free reviews", async () => {
  const pg = new Client({ connectionString: database.url });
  await pg.connect();
  try {
    await pg.query("CREATE SCHEMA upgrade_test");
    await pg.query("SET search_path TO upgrade_test");
    const target = "202612260005_review_reconnect_and_schema";
    const sql = (dir: string) =>
      readFileSync("prisma/migrations/" + dir + "/migration.sql", "utf8");
    for (const dir of readdirSync("prisma/migrations")
      .filter((s) => /^\d+_/.test(s) && s < target)
      .sort()) {
      await pg.query(sql(dir));
    }
    await pg.query(`
   INSERT INTO "Test" (id,name) VALUES ('t','preserve me');
   INSERT INTO "user" (id,name,email,"updatedAt") VALUES ('u','test','user@example.test',now());
   INSERT INTO repository (id,"githubId",name,owner,"fullName",url,"userId","updatedAt") VALUES ('r',1,'repo','org','org/repo','https://example.test','u',now());
   INSERT INTO "RepositoryReviewUsage" ("repositoryId",count) VALUES ('r',3);
   INSERT INTO review (id,"repositoryId","prNumber","prTitle","prUrl","headSha",review,status,pipeline,"meteringVersion","generationCalls",coverage,"updatedAt")
    SELECT k,'r',1,'title','url',k,'saved text','DONE','legacy',1,c,jsonb_build_object('mode','legacy','input',scope),now()
    FROM (VALUES ('empty',0,'none'),('real',1,'supplied'),('uncertain',1,'none')) AS samples(k,c,scope);
   INSERT INTO index_snapshot (id,"repositoryId",sha) VALUES ('s','r','sha');
   INSERT INTO index_snippet ("snapshotId","vectorId",path,snippet) VALUES ('s','v','main.ts','saved snippet');
  `);
    const before = (await pg.query('SELECT "updatedAt" FROM index_snapshot'))
      .rows;
    await pg.query(sql(target));
    expect((await pg.query('SELECT * FROM "LegacyTestArchive"')).rows).toEqual([
      { id: "t", name: "preserve me" },
    ]);
    expect(
      (await pg.query('SELECT "updatedAt" FROM index_snapshot')).rows,
    ).toEqual(before);
    await pg.query("UPDATE index_snapshot SET id='moved' WHERE id='s'");
    expect(
      (await pg.query('SELECT "snapshotId",snippet FROM index_snippet')).rows,
    ).toEqual([{ snapshotId: "moved", snippet: "saved snippet" }]);
    expect(
      (await pg.query('SELECT count FROM "RepositoryReviewUsage"')).rows,
    ).toEqual([{ count: 2 }]);
    expect(
      (
        await pg.query(
          'SELECT id, review, "quotaRefunded" FROM review ORDER BY id',
        )
      ).rows,
    ).toEqual(
      ["empty", "real", "uncertain"].map((id) => ({
        id,
        review: "saved text",
        quotaRefunded: id === "empty",
      })),
    );
  } finally {
    await pg.end();
  }
}, 30000);
