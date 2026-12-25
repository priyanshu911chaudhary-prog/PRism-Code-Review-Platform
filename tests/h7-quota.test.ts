import { beforeAll, afterAll, expect, test, vi } from "vitest";
import {
  createRepository,
  createUser,
  startDatabase,
} from "./helpers/postgres";
vi.mock("server-only", () => ({}));
let database: Awaited<ReturnType<typeof startDatabase>>;
beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => {
  await database?.stop();
});
test("H7 reserves five of twenty distinct jobs and refunds a terminal failure once", async () => {
  const { reserveReview, finishUnposted } =
    await import("../src/modules/ai/lib/jobs");
  const db = database.db;
  const repo = await createRepository(db, (await createUser(db)).id);
  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      reserveReview(db, repo.id, 1, String(i)),
    ),
  );
  const jobs = results.filter((job) => job !== null);
  expect(jobs).toHaveLength(5);
  const job = jobs[0]!;
  const retry = await reserveReview(db, repo.id, 1, job.headSha);
  expect(retry?.id).toBe(job.id);
  await Promise.all(
    [1, 2].map(() => finishUnposted(db, job.id, "FAILED", "provider failed")),
  );
  expect(
    await db.review.findUniqueOrThrow({ where: { id: job.id } }),
  ).toMatchObject({ status: "FAILED", error: "provider failed" });
  expect(
    await db.repositoryReviewUsage.findUniqueOrThrow({
      where: { repositoryId: repo.id },
    }),
  ).toMatchObject({ count: 4 });
});

test("active Pro subscriptions are capped at twenty-five reviews per repository", async () => {
  const { reserveReview } = await import("../src/modules/ai/lib/jobs");
  const user = await createUser(database.db);
  await database.db.user.update({
    where: { id: user.id },
    data: {
      subscriptionTier: "PRO",
      paidThrough: new Date(Date.now() + 86400000),
    },
  });
  const repo = await createRepository(database.db, user.id);
  const results = await Promise.all(
    Array.from({ length: 35 }, (_, i) =>
      reserveReview(database.db, repo.id, 2, `pro-${i}`),
    ),
  );

  expect(results.filter(Boolean)).toHaveLength(25);
  expect(
    await database.db.repositoryReviewUsage.findUniqueOrThrow({
      where: { repositoryId: repo.id },
    }),
  ).toMatchObject({ count: 25 });
});
