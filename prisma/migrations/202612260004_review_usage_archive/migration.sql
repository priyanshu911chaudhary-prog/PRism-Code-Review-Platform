CREATE TABLE "ReviewUsageArchive" (
  "id" SERIAL PRIMARY KEY,
  "reviewId" TEXT NOT NULL REFERENCES "review"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "archivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "pipeline" TEXT,
  "proPeriod" TIMESTAMP(3),
  "meteringVersion" INTEGER,
  "inputTokens" INTEGER NOT NULL,
  "outputTokens" INTEGER NOT NULL,
  "cachedInputTokens" INTEGER NOT NULL,
  "embeddingTokens" INTEGER NOT NULL,
  "generationCalls" INTEGER NOT NULL,
  "embeddingCalls" INTEGER NOT NULL,
  "unknownUsageCalls" INTEGER NOT NULL,
  "estimatedCostUsd" DOUBLE PRECISION NOT NULL
);
CREATE INDEX "ReviewUsageArchive_reviewId_idx" ON "ReviewUsageArchive"("reviewId");
