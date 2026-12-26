import { readFileSync } from "node:fs";
import { Client } from "pg";
import { vi, beforeAll, afterAll, expect, test } from "vitest";
import {
  createUser,
  createRepository,
  startDatabase,
} from "./helpers/postgres";
import { connect, disconnect } from "@/modules/repository/lib/connections";
import { retireGithubRepository } from "@/modules/github/lib/push";
import { hookRemover } from "@/modules/github/lib/github";
import { reserveReview } from "@/modules/ai/lib/jobs";
import { publishReview } from "@/modules/ai/lib/publish";
import { reviewBalances } from "@/modules/payment/lib/usage";
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: { NEXT_PUBLIC_DEMO_MODE: "true" } }));
vi.mock("@/lib/auth", () => ({ auth: {} }));
vi.mock("@/lib/db", () => ({ default: {} }));
vi.mock("octokit", () => {
  const missing = async () => {
    throw Object.assign(Error("repository missing"), { status: 404 });
  };
  return {
    Octokit: class {
      rest = { repos: { deleteWebhook: missing, listWebhooks: missing } };
      paginate = missing;
    },
  };
});
let database: Awaited<ReturnType<typeof startDatabase>>;
beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => database?.stop());
test("confirmed GitHub deletion frees a connection slot even when GitHub can no longer list hooks", async () => {
  const { db } = database,
    user = await createUser(db);
  const activate = (id: number) =>
    connect(db, user.id, "org", "r" + id, id, {
      repository: async () => ({
        id,
        name: "r" + id,
        owner: { login: "org" },
        html_url: "https://github.com/org/r" + id,
      }),
      hook: async () => id + 100,
    });
  const deleted = await activate(41);
  for (const i of [42, 43, 44, 45]) await activate(i);
  const saved = (await reserveReview(db, deleted.id, 1, "saved"))!;
  const pending = (await reserveReview(db, deleted.id, 2, "queued"))!;
  await db.review.update({
    where: { id: saved.id },
    data: { status: "DONE", review: "Published", githubCommentId: BigInt(87) },
  });
  await db.review.update({
    where: { id: pending.id },
    data: { status: "POSTING", review: "Draft", diff: "temporary patch" },
  });
  await retireGithubRepository(db, "deletion-41", BigInt(41));
  await retireGithubRepository(db, "deletion-41", BigInt(41));
  expect(
    await db.repository.findUniqueOrThrow({ where: { id: deleted.id } }),
  ).toMatchObject({ disconnectedAt: expect.any(Date), githubHookId: null });
  expect(
    await db.review.findUniqueOrThrow({ where: { id: saved.id } }),
  ).toMatchObject({
    status: "DONE",
    review: "Published",
    githubCommentId: BigInt(87),
    quotaRefunded: false,
  });
  expect(
    await db.review.findUniqueOrThrow({ where: { id: pending.id } }),
  ).toMatchObject({
    status: "SUPERSEDED",
    review: "Draft",
    quotaRefunded: true,
    diff: null,
  });
  expect((await reviewBalances(db, user)).account.current).toBe(1);
  expect(
    await db.userUsage.findUniqueOrThrow({ where: { userId: user.id } }),
  ).toMatchObject({ repositoriesCount: 4 });
  await disconnect(
    db,
    user.id,
    deleted.id,
    await hookRemover(),
    deleted.generation,
  );
  const active = await db.repository.count({
    where: { userId: user.id, disconnectedAt: null },
  });
  expect(active).toBe(4);
  await expect(activate(46)).resolves.toMatchObject({ disconnectedAt: null });
});
test.each(["inline", "comment"])(
  "recover an accepted %s after a lost response and a later commit",
  async (kind) => {
    const { db } = database,
      user = await createUser(db),
      repo = await createRepository(db, user.id);
    const row = await reserveReview(db, repo.id, 1, "original");
    if (!row) throw Error("admission failed");
    const id = row.id;
    await db.review.update({
      where: { id },
      data: { status: "POSTING", review: "Saved feedback" },
    });
    const marker = "<!-- prism-review:" + id + " -->";
    const link =
      "https://github.com/org/repo/pull/1#" +
      (kind === "inline" ? "pullrequestreview-" : "issuecomment-") +
      "123";
    const find = async (m: string) =>
      m === marker ? { id: 123, html_url: link } : null;
    const inline = vi.fn(),
      create = vi.fn(),
      update = vi.fn();
    await publishReview(db, id, "Title", "Saved feedback", {
      head: async () => "new-commit",
      findInline: kind === "inline" ? find : async () => null,
      find: kind === "comment" ? find : async () => null,
      inline,
      create,
      update,
    });
    const current = await db.review.findUniqueOrThrow({ where: { id } });
    const balance = (await reviewBalances(db, user)).account.current;
    expect(current.githubPostUrl).toBe(link);
    expect(current.publishedAt).toBeInstanceOf(Date);
    expect(inline).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(current).toMatchObject({
      status: "DONE",
      review: "Saved feedback",
      quotaRefunded: false,
      [kind === "inline" ? "githubReviewId" : "githubCommentId"]: BigInt(123),
    });
    expect(balance).toBe(1);
  },
);

test("backfills confirmed deletions once without changing live connections or losing review history", async () => {
  const { db, url } = database,
    user = await createUser(db);
  const gone = await createRepository(db, user.id);
  const live = await createRepository(db, user.id);
  await db.userUsage.upsert({
    where: { userId: user.id },
    create: { userId: user.id, repositoriesCount: 2 },
    update: { repositoriesCount: 2 },
  });
  const saved = (await reserveReview(db, gone.id, 1, "saved"))!;
  const draft = (await reserveReview(db, gone.id, 2, "pending"))!;
  await db.review.update({
    where: { id: saved.id },
    data: {
      status: "DONE",
      review: "Published",
      githubReviewId: BigInt(12),
      inputTokens: 125,
    },
  });
  await db.review.update({
    where: { id: draft.id },
    data: { status: "POSTING", review: "Draft", inputTokens: 88 },
  });
  await db.repository.update({
    where: { id: gone.id },
    data: { indexError: "GitHub repository deleted" },
  });
  await db.repository.update({
    where: { id: live.id },
    data: { indexError: "Provider HTTP 404" },
  });
  const sql = readFileSync(
    "prisma/migrations/202612260006_release_deleted_connections/migration.sql",
    "utf8",
  );
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(sql);
    await client.query(sql);
  } finally {
    await client.end();
  }
  expect(
    await db.repository.findUniqueOrThrow({ where: { id: gone.id } }),
  ).toMatchObject({ disconnectedAt: expect.any(Date) });
  expect(
    await db.repository.findUniqueOrThrow({ where: { id: live.id } }),
  ).toMatchObject({ disconnectedAt: null });
  expect(
    await db.review.findUniqueOrThrow({ where: { id: saved.id } }),
  ).toMatchObject({
    status: "DONE",
    review: "Published",
    githubReviewId: BigInt(12),
    inputTokens: 125,
    quotaRefunded: false,
  });
  expect(
    await db.review.findUniqueOrThrow({ where: { id: draft.id } }),
  ).toMatchObject({
    status: "SUPERSEDED",
    review: "Draft",
    inputTokens: 88,
    quotaRefunded: true,
  });
  expect((await reviewBalances(db, user)).account.current).toBe(1);
  expect(
    await db.userUsage.findUniqueOrThrow({ where: { userId: user.id } }),
  ).toMatchObject({ repositoriesCount: 1 });
});
