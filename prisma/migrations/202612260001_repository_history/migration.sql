BEGIN;
ALTER TABLE "user" ADD COLUMN "billingPeriodStart" TIMESTAMP(3);
ALTER TABLE repository
  ADD COLUMN "disconnectedAt" TIMESTAMP(3),
  ADD COLUMN "connectedAt" TIMESTAMP(3),
  ADD COLUMN generation INTEGER NOT NULL DEFAULT 1;
UPDATE repository SET "connectedAt" = "createdAt";
ALTER TABLE repository ALTER COLUMN "connectedAt" SET NOT NULL,
  ALTER COLUMN "connectedAt" SET DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX "repository_githubId_disconnectedAt_idx" ON repository ("githubId", "disconnectedAt");
ALTER TABLE review ADD COLUMN "proPeriod" TIMESTAMP(3),
  ADD COLUMN generation INTEGER NOT NULL DEFAULT 1;
CREATE INDEX "review_repositoryId_proPeriod_quotaRefunded_idx"
  ON review ("repositoryId", "proPeriod", "quotaRefunded");
ALTER TABLE "userUsage" ADD COLUMN "recentConnections" TIMESTAMP(3)[] NOT NULL DEFAULT ARRAY[]::TIMESTAMP(3)[];
UPDATE "userUsage" u SET "repositoriesCount" =
  (SELECT count(*) FROM repository r WHERE r."userId" = u."userId");
COMMIT;
