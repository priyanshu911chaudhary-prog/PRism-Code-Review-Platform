import { embed } from "ai";
import { google } from "@/lib/ai";
import { env } from "@/env";
import { embeddingModel, type ReviewMeter } from "./review-meter";

// Gemini's embedContent endpoint can omit usage. Count the identical query
// with the same model. Billing gaps must never block retrieval or bill bytes.
async function countQuery(text: string) {
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        embeddingModel +
        ":countTokens",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": env.GOOGLE_GENERATIVE_AI_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ contents: [{ parts: [{ text }] }] }),
        signal: AbortSignal.timeout(3000),
        redirect: "error",
      },
    );
    if (!response.ok) return;
    const data = await response.json();
    if (Number.isSafeInteger(data.totalTokens) && data.totalTokens > 0)
      return Number(data.totalTokens);
  } catch {
    return;
  }
}

export async function queryEmbedding(text: string, meter: ReviewMeter) {
  const result = await embed({
    model: google.embeddingModel(embeddingModel),
    value: text,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(15000),
  }).catch((error) => {
    meter.embedding();
    throw error;
  });
  const tokens =
    result.usage.tokens > 0 ? result.usage.tokens : await countQuery(text);
  meter.embedding(tokens);
  return { embedding: result.embedding, tokens };
}
