BEGIN;
-- Previous versions recorded this exact marker only on GitHub's deletion event.
-- Never infer deletion from a generic provider failure or a missing webhook.
CREATE TEMP TABLE deleted_connections ON COMMIT DROP AS
  SELECT id, "userId" FROM repository
  WHERE "disconnectedAt" IS NULL AND "indexError" = 'GitHub repository deleted'
  FOR UPDATE;

-- Keep all review rows, draft text, findings, publication receipts and metering.
-- Cancel unfinished work and refund each outstanding reservation exactly once.
WITH refunded AS (
  UPDATE review SET status = 'SUPERSEDED', error = 'Repository disconnected',
    "quotaRefunded" = true, "updatedAt" = now(), diff = NULL, description = NULL,
    context = '{}', "graphState" = NULL
  WHERE "repositoryId" IN (SELECT id FROM deleted_connections)
    AND status NOT IN ('DONE','POSTED','SUPERSEDED','FAILED') AND NOT "quotaRefunded"
  RETURNING "repositoryId"
), credits AS (
  SELECT "repositoryId", count(*)::int AS amount FROM refunded GROUP BY "repositoryId"
)
UPDATE "RepositoryReviewUsage" u SET count = greatest(0, u.count - credits.amount)
FROM credits WHERE credits."repositoryId" = u."repositoryId";

UPDATE index_snapshot SET status = 'SUPERSEDED', "restartCount" = 0, error = NULL, "updatedAt" = now()
WHERE "repositoryId" IN (SELECT id FROM deleted_connections) AND status IN ('BUILDING','READY');

UPDATE repository SET "disconnectedAt" = now(), "updatedAt" = now(),
  "githubHookId" = NULL, "indexedAt" = NULL, "lastIndexIntent" = NULL
WHERE id IN (SELECT id FROM deleted_connections);

UPDATE "userUsage" u SET "repositoriesCount" = (
  SELECT count(*) FROM repository r WHERE r."userId" = u."userId" AND r."disconnectedAt" IS NULL
), "updatedAt" = now()
WHERE u."userId" IN (SELECT "userId" FROM deleted_connections);

COMMIT;
