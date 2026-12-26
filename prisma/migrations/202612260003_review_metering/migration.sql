-- Historical estimates did not capture all usage. Leave their version unset.
ALTER TABLE "review"
  ADD COLUMN "meteringVersion" INTEGER,
  ADD COLUMN "cachedInputTokens" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "generationCalls" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "embeddingCalls" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "unknownUsageCalls" INTEGER NOT NULL DEFAULT 0;
