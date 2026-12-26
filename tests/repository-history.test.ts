import { afterAll, beforeAll, expect, test, vi } from "vitest";
import {
  createRepository,
  createUser,
  startDatabase,
} from "./helpers/postgres";
import {
  reserveReview,
  reserveReviewOutcome,
  finishUnposted,
} from "@/modules/ai/lib/jobs";
import { connect, disconnect } from "@/modules/repository/lib/connections";
import { reviewBalances } from "@/modules/payment/lib/usage";
import { dashboardMetrics } from "@/modules/dashboard/lib/metrics";
import { dispatchReview } from "@/modules/github/lib/dispatch-review";
import { failIndex } from "@/lib/queue/index-recovery";
vi.mock("server-only", () => ({}));
let database: Awaited<ReturnType<typeof startDatabase>>;
beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => database?.stop());

test("a disconnect retires work, retains published history and protects the next connection", async () => {
  const { db } = database;
  const user = await createUser(db);
  const remote = {
    repository: async () => ({
      id: 42,
      name: "repo",
      owner: { login: "org" },
      html_url: "https://github.com/org/repo",
    }),
    hook: vi.fn(async () => 123),
  };
  const activate = () => connect(db, user.id, "org", "repo", 42, remote);
  const repo = await activate();
  const where = { repositoryId: repo.id };
  const old = await db.queueOutbox.findFirstOrThrow({
    where: { targetId: repo.id },
  });
  await db.indexSnapshot.create({
    data: { repositoryId: repo.id, sha: "first", status: "READY" },
  });
  for (let i = 0; i < 5; i++) await reserveReview(db, repo.id, 1, String(i));
  await db.review.updateMany({
    where: { ...where, headSha: { not: "4" } },
    data: { status: "POSTED", review: "History" },
  });
  await db.review.updateMany({
    where: { ...where, headSha: "3" },
    data: { status: "POSTING" },
  });
  const remove = Object.assign(
    vi.fn(async () => {}),
    { findPost: vi.fn(async () => ({ inline: true, id: 77 })) },
  );
  await disconnect(db, user.id, repo.id, remove);
  await disconnect(db, user.id, repo.id, remove);
  expect(remove).toHaveBeenCalledOnce();
  expect(remove.findPost).toHaveBeenCalledOnce();
  expect(
    await db.review.findFirst({ where: { ...where, headSha: "3" } }),
  ).toMatchObject({
    status: "DONE",
    githubReviewId: BigInt(77),
    quotaRefunded: false,
  });
  expect(await db.indexSnapshot.findFirst({ where })).toMatchObject({
    status: "SUPERSEDED",
  });
  expect(
    await db.review.count({ where: { ...where, review: "History" } }),
  ).toBe(4);
  expect(
    await db.review.findFirst({ where: { ...where, headSha: "4" } }),
  ).toMatchObject({ status: "SUPERSEDED", quotaRefunded: true });
  expect(await reserveReview(db, repo.id, 2, "offline")).toBeNull();
  const metrics = await dashboardMetrics(
    db,
    user.id,
    new Date(),
    async () => ({ weeks: [], totalContributions: 0 }),
    async () => ({ total: 0, dates: [] }),
  );
  expect(metrics).toMatchObject({ totalReviews: 4, totalRepos: 0 });
  expect((await reviewBalances(db, user)).account).toMatchObject({
    current: 4,
    pending: 0,
  });
  await db.githubDelivery.create({
    data: {
      id: "gap",
      githubId: 42,
      headSha: "gap",
      prNumber: 2,
      receivedAt: new Date(0),
    },
  });
  const [active] = await Promise.all([activate(), activate()]);
  expect(active).toMatchObject({
    id: repo.id,
    generation: 2,
    disconnectedAt: null,
  });
  expect(remote.hook).toHaveBeenCalledTimes(2);
  expect(
    (await db.userUsage.findUniqueOrThrow({ where: { userId: user.id } }))
      .recentConnections,
  ).toHaveLength(2);
  await disconnect(db, user.id, repo.id, remove, 1);
  await dispatchReview(db, "gap");
  await db.$transaction((tx) => failIndex(tx, repo.id, "stale", old.id));
  expect(
    await db.repository.findUnique({ where: { id: repo.id } }),
  ).toMatchObject({ indexError: null, disconnectedAt: null });
  expect(await db.review.count({ where })).toBe(5);
  expect(await reserveReview(db, repo.id, 2, "fifth")).toBeTruthy();
  expect(await reserveReview(db, repo.id, 2, "sixth")).toBeNull();
});

test("Free survives upgrades and expiry while Pro resets at renewal and refunds stay in their original period", async () => {
  const { db } = database;
  const user = await createUser(db);
  const repo = await createRepository(db, user.id);
  const where = { id: user.id };
  expect((await reserveReview(db, repo.id, 1, "free"))?.pipeline).toBe(
    "legacy",
  );
  const first = await db.user.update({
    where,
    data: {
      subscriptionTier: "PRO",
      billingPeriodStart: new Date(1),
      paidThrough: new Date(Date.now() + 86400000),
    },
  });
  expect((await reviewBalances(db, first)).account.current).toBe(0);
  const old = await reserveReview(db, repo.id, 1, "pro");
  expect(old?.pipeline).toBe("graph");
  expect((await reviewBalances(db, first)).account.current).toBe(1);
  const renewed = await db.user.update({
    where,
    data: { billingPeriodStart: new Date(2) },
  });
  expect((await reviewBalances(db, renewed)).account.current).toBe(0);
  await reserveReview(db, repo.id, 1, "new");
  await finishUnposted(db, old!.id, "FAILED");
  expect((await reviewBalances(db, renewed)).account.current).toBe(1);
  const expired = await db.user.update({
    where,
    data: { paidThrough: new Date(3) },
  });
  expect((await reviewBalances(db, expired)).account.current).toBe(1);
  expect((await reserveReview(db, repo.id, 1, "after-expiry"))?.pipeline).toBe(
    "legacy",
  );
});

test.each([
  ["FREE", 5, 5],
  ["PRO", 10, 25],
] as const)(
  "%s prevents rotation and serializes the last account slot",
  async (tier, slots, perRepo) => {
    const { db } = database;
    const user = await db.user.update({
      where: { id: (await createUser(db)).id },
      data: {
        subscriptionTier: tier,
        billingPeriodStart: tier === "PRO" ? new Date(1) : null,
      },
    });
    for (let i = 0; i < slots; i++) {
      const repo = await createRepository(db, user.id);
      const count = perRepo - (i === 0 ? 1 : 0);
      await db.repositoryReviewUsage.create({
        data: { repositoryId: repo.id, count },
      });
      await db.review.createMany({
        data: Array.from({ length: count }, (_, n) => ({
          repositoryId: repo.id,
          headSha: String(n),
          prNumber: 1,
          prTitle: "PR",
          prUrl: "url",
          status: "POSTED" as const,
          review: "done",
          proPeriod: user.billingPeriodStart,
        })),
      });
      await db.repository.update({
        where: { id: repo.id },
        data: { disconnectedAt: new Date() },
      });
    }
    const repos = await Promise.all([
      createRepository(db, user.id),
      createRepository(db, user.id),
    ]);
    const results = await Promise.all(
      repos.map((repo, i) =>
        db.$transaction((tx) =>
          reserveReviewOutcome(tx, repo.id, 1, "last", user.id, Boolean(i)),
        ),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([
      "account-quota",
      "queued",
    ]);
    expect((await reviewBalances(db, user)).account.current).toBe(
      slots * perRepo,
    );
  },
);

test("shared hooks survive the first disconnect, renamed repositories keep their ID and reactivation requires a slot", async () => {
  const { db } = database;
  const a = await createUser(db),
    b = await createUser(db);
  let name = "old";
  const remote = {
    repository: async () => ({
      id: 73,
      name,
      owner: { login: "org" },
      html_url: "https://github.com/org/" + name,
    }),
    hook: vi.fn(async () => 412),
  };
  const activate = (id: string) => connect(db, id, "org", name, 73, remote);
  const first = await activate(a.id);
  const second = await activate(b.id);
  const job = await reserveReview(db, first.id, 1, "sha");
  await db.review.update({
    where: { id: job!.id },
    data: { status: "DONE", review: "retained" },
  });
  const remove = vi.fn(async () => {});
  await disconnect(db, a.id, first.id, remove);
  expect(remove).not.toHaveBeenCalled();
  expect((await reviewBalances(db, b)).account.current).toBe(0);
  await disconnect(db, b.id, second.id, remove);
  expect(remove).toHaveBeenCalledOnce();
  const slots = await Promise.all(
    Array.from({ length: 5 }, () => createRepository(db, a.id)),
  );
  name = "renamed";
  await expect(activate(a.id)).rejects.toThrow("Repository limit reached");
  expect(remote.hook).toHaveBeenCalledTimes(2);
  await db.repository.update({
    where: { id: slots[0].id },
    data: { githubHookId: 51 },
  });
  await disconnect(db, a.id, slots[0].id, remove);
  expect(await activate(a.id)).toMatchObject({
    id: first.id,
    fullName: "org/renamed",
  });
  expect((await reviewBalances(db, a)).byId.get(first.id)?.current).toBe(1);
  expect(
    await db.userUsage.findUnique({ where: { userId: a.id } }),
  ).toMatchObject({ repositoriesCount: 5 });
});

test("disconnecting a fully used repository cannot reset Free usage, even across a failed removal", async () => {
  const { db } = database;
  const user = await createUser(db);
  const remote = {
    repository: async () => ({
      id: 92,
      name: "demo",
      owner: { login: "org" },
      html_url: "https://github.com/org/demo",
    }),
    hook: async () => 712,
  };
  const activate = () => connect(db, user.id, "org", "demo", 92, remote);
  const repo = await activate();
  for (let i = 0; i < 5; i++) await reserveReview(db, repo.id, 1, String(i));
  await db.review.updateMany({
    where: { repositoryId: repo.id },
    data: { status: "DONE" },
  });
  await expect(
    disconnect(db, user.id, repo.id, async () => {
      throw Error("offline");
    }),
  ).rejects.toThrow("offline");
  expect(
    (await db.repository.findUniqueOrThrow({ where: { id: repo.id } }))
      .disconnectedAt,
  ).toBeNull();
  await disconnect(db, user.id, repo.id, async () => {});
  expect((await reviewBalances(db, user)).account.current).toBe(5);
  const active = await activate();
  expect(await reserveReview(db, active.id, 1, "another")).toBeNull();
  expect(
    await db.review.count({
      where: { repositoryId: active.id, status: "DONE" },
    }),
  ).toBe(5);
});
