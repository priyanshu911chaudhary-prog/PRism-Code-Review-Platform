import type { Prisma, PrismaClient } from "@/generated/prisma/client";
export async function rearmIndex(
  tx: Prisma.TransactionClient,
  targetId: string,
) {
  const key = { job: "index-repo", targetId };
  await tx.queueOutbox.upsert({
    where: { job_targetId: key },
    create: key,
    update: {
      id: crypto.randomUUID(),
      publishedAt: null,
      availableAt: new Date(),
      attempts: 0,
      error: null,
    },
  });
}
export async function acceptPush(
  db: PrismaClient,
  id: string,
  githubId: bigint,
) {
  await db.$transaction(async (tx) => {
    const receipt = await tx.githubDelivery.createMany({
      data: { id },
      skipDuplicates: true,
    });
    if (!receipt.count) return;
    // The worker can hold a connection lock during an external call. A push only rearms
    // the outbox. Its new intent ID remains observable even if the earlier build finishes later.
    const rows = await tx.repository.findMany({
      where: { disconnectedAt: null, githubId, indexError: null },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    for (const r of rows) await rearmIndex(tx, r.id);
  });
}

export async function retireGithubRepository(
  db: PrismaClient,
  id: string,
  githubId: bigint,
) {
  await db.$transaction(
    async (tx) => {
      const receipt = await tx.githubDelivery.createMany({
        data: { id },
        skipDuplicates: true,
      });
      if (!receipt.count) return;
      const { disconnectLocked, lockGitHubRepository } =
        await import("@/modules/repository/lib/connections");
      await lockGitHubRepository(tx, githubId);
      const rows = await tx.repository.findMany({
        where: { disconnectedAt: null, githubId },
        select: { id: true, userId: true, generation: true },
        orderBy: { userId: "asc" },
      });
      for (const r of rows) {
        await disconnectLocked(tx, r.userId, r.id, r.generation, null);
      }
    },
    { timeout: 900000 },
  );
}
