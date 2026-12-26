import type { LanguageModelUsage } from "ai";
import type { Prisma } from "@/generated/prisma/client";

export const reviewModel = "gemini-3.6-flash";
export const embeddingModel = "gemini-embedding-2";

type Generation = {
  input: number;
  output: number;
  cached?: number;
  incomplete?: boolean;
};
export function generationUsage(usage: LanguageModelUsage): Generation {
  return {
    input: usage.inputTokens ?? 0,
    output: usage.outputTokens ?? 0, // SDK total already includes thinking tokens.
    cached: usage.inputTokenDetails.cacheReadTokens ?? 0,
    incomplete:
      usage.inputTokens == null ||
      usage.outputTokens == null ||
      !usage.inputTokens,
  };
}

// Standard USD list prices per million tokens, including implicit cache reads.
// https://ai.google.dev/gemini-api/docs/pricing#gemini-3.6-flash
export function estimateUsd(
  { input, output, cached = 0 }: Generation,
  embeddings: number,
  at: Date,
) {
  const factor = at.getTime() >= Date.UTC(2027, 0, 1) ? 2 : 1;
  return (
    ((0.75 * (input - cached) + 0.075 * cached + 3.75 * output) * factor +
      0.2 * embeddings) /
    1e6
  );
}

// One meter per locked stage. Persist spent tokens even if validation or retrieval
// fails, then let the queue retry after the accounting transaction commits.
export class ReviewMeter {
  input = 0;
  output = 0;
  cached = 0;
  embeddings = 0;
  generationCalls = 0;
  embeddingCalls = 0;
  unknown = 0;
  cost = 0;

  generation(counts?: Generation) {
    this.generationCalls++;
    if (!counts || counts.incomplete) this.unknown++;
    if (!counts) return;
    this.input += counts.input;
    this.output += counts.output;
    this.cached += counts.cached ?? 0;
    this.cost += estimateUsd(counts, 0, new Date());
  }
  embedding(tokens?: number) {
    this.embeddingCalls++;
    if (!tokens || !Number.isSafeInteger(tokens) || tokens < 0) {
      this.unknown++;
      return;
    }
    this.embeddings += tokens;
    this.cost += estimateUsd({ input: 0, output: 0 }, tokens, new Date());
  }
  increments(): Prisma.ReviewUpdateInput {
    return {
      inputTokens: { increment: this.input },
      outputTokens: { increment: this.output },
      cachedInputTokens: { increment: this.cached },
      embeddingTokens: { increment: this.embeddings },
      generationCalls: { increment: this.generationCalls },
      embeddingCalls: { increment: this.embeddingCalls },
      unknownUsageCalls: { increment: this.unknown },
      estimatedCostUsd: { increment: this.cost },
    };
  }
}

export async function meteredStage<T>(
  tx: Prisma.TransactionClient,
  id: string,
  run: (meter: ReviewMeter) => Promise<T>,
) {
  const meter = new ReviewMeter();
  try {
    const value = await run(meter);
    return { ok: true as const, value, usage: meter.increments() };
  } catch (error) {
    await tx.review.update({ where: { id }, data: meter.increments() });
    return { ok: false as const, error };
  }
}
