BEGIN;

-- Preserve bootstrap data, including any user-entered rows and their IDs.
ALTER TABLE "Test" RENAME TO "LegacyTestArchive";
ALTER TABLE "LegacyTestArchive" RENAME CONSTRAINT "Test_pkey" TO "LegacyTestArchive_pkey";

-- Mirror the update behavior of index_file. Keep the existing timestamp default.
ALTER TABLE index_snippet
  DROP CONSTRAINT "index_snippet_snapshotId_fkey",
  ADD CONSTRAINT "index_snippet_snapshotId_fkey" FOREIGN KEY ("snapshotId")
    REFERENCES index_snapshot(id) ON DELETE CASCADE ON UPDATE CASCADE;

-- Canceled work retains its original identity so old deliveries cannot run new work.
CREATE UNIQUE INDEX "review_revision_generation_key"
  ON review ("repositoryId", "prNumber", "headSha", "privateReview", generation);
DROP INDEX "review_repositoryId_prNumber_headSha_privateReview_key";

-- Restore only provable, unrefunded Free charges for completed empty briefs.
-- Keep the published record, timestamps, receipts and all metered usage.
WITH refunded AS (
  UPDATE review SET "quotaRefunded" = true
  WHERE pipeline = 'legacy' AND "proPeriod" IS NULL AND NOT "quotaRefunded"
    AND status IN ('DONE', 'POSTED') AND "meteringVersion" = 1 AND "generationCalls" = 0
    AND coverage->>'mode' = 'legacy' AND coverage->>'input' = 'none'
  RETURNING "repositoryId"
), credits AS (
  SELECT "repositoryId", count(*)::int AS amount FROM refunded GROUP BY "repositoryId"
)
UPDATE "RepositoryReviewUsage" u SET count = greatest(0, u.count - credits.amount)
FROM credits WHERE credits."repositoryId" = u."repositoryId";

COMMIT;
