import type { PrismaClient } from "@/generated/prisma/client";
import { rearmIndex } from "@/modules/github/lib/push";

export async function retryFailedIndex(
  db: PrismaClient,
  userId: string,
  id: string,
  generation: number,
  failedAt: Date,
) {
  return db.$transaction(async (tx) => {
    // Only one request for this failure may win, including across tabs.
    const result = await tx.repository.updateMany({
      where: {
        id,
        userId,
        generation,
        updatedAt: failedAt,
        disconnectedAt: null,
        indexedAt: null,
        indexError: { not: null },
        NOT: { indexError: "GitHub repository deleted" },
      },
      data: { indexError: null },
    });
    if (!result.count) return false;
    await rearmIndex(tx, id);
    return true;
  });
}

export async function activeProgress(
  db: PrismaClient,
  builds: { id: string; repositoryId: string; totalFiles: number | null }[],
) {
  const progress = new Map<
    string,
    { total: number | null; processed: number; chunks: number }
  >();
  if (!builds.length) return progress;
  // Count only committed checkpoints. Never read pending vectors or file contents.
  const groups = await db.indexFile.groupBy({
    by: ["snapshotId", "done"],
    where: { snapshotId: { in: builds.map((b) => b.id) } },
    _count: { _all: true },
    _sum: { count: true },
  });
  for (const build of builds) {
    const rows = groups.filter((row) => row.snapshotId === build.id);
    const processed = rows.find((row) => row.done)?._count._all ?? 0;
    progress.set(build.repositoryId, {
      total:
        build.totalFiles !== null && build.totalFiles >= processed
          ? build.totalFiles
          : null,
      processed,
      chunks: rows.reduce((n, row) => n + (row._sum.count ?? 0), 0),
    });
  }
  return progress;
}
