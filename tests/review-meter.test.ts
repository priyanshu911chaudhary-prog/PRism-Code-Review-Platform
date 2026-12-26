import { afterEach, expect, test, vi } from "vitest";
import {
  estimateUsd,
  ReviewMeter,
  meteredStage,
} from "../src/modules/ai/lib/review-meter";
import { queryEmbedding } from "../src/modules/ai/lib/query-embedding";
import type { Prisma } from "../src/generated/prisma/client";

vi.mock("@/lib/ai", () => ({ google: { embeddingModel: () => ({}) } }));
vi.mock("@/env", () => ({ env: { GOOGLE_GENERATIVE_AI_API_KEY: "example" } }));
vi.mock("ai", () => ({
  embed: async () => ({ embedding: [1], usage: { tokens: 0 } }),
}));
afterEach(() => {
  vi.unstubAllGlobals();
});

test("prices cached input and all output at the rate in effect, independently of embeddings", () => {
  const use = { input: 1000, cached: 100, output: 400 };
  expect(estimateUsd(use, 200, new Date("2026-12-31T23:59:59Z"))).toBeCloseTo(
    0.0022225,
    10,
  );
  expect(estimateUsd(use, 200, new Date("2027-01-01T00:00:00Z"))).toBeCloseTo(
    0.004405,
    10,
  );
});
test("embedding usage falls back to model counts, never to bytes", async () => {
  const meter = new ReviewMeter();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ totalTokens: 6 }))
    .mockRejectedValueOnce(Error("missing"));
  vi.stubGlobal("fetch", fetch);
  await queryEmbedding("test text", meter);
  await queryEmbedding("unknown", meter);
  expect(fetch.mock.calls[0][0]).toContain("gemini-embedding-2:countTokens");
  expect(meter).toMatchObject({ embeddings: 6, embeddingCalls: 2, unknown: 1 });
});
test("a failed stage saves only counters, including earlier successful requests", async () => {
  const update = vi.fn();
  const tx = { review: { update } } as unknown as Prisma.TransactionClient;
  const stage = await meteredStage(tx, "id", async (m) => {
    m.embedding(13);
    m.generation({ input: 35, output: 21, cached: 5 });
    m.generation();
    throw Error("validation failed");
  });
  expect(stage.ok).toBe(false);
  expect(update).toHaveBeenCalledExactlyOnceWith({
    where: { id: "id" },
    data: expect.objectContaining({
      inputTokens: { increment: 35 },
      outputTokens: { increment: 21 },
      embeddingTokens: { increment: 13 },
      generationCalls: { increment: 2 },
      unknownUsageCalls: { increment: 1 },
    }),
  });
});
