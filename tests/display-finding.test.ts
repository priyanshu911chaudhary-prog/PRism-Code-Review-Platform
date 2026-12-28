import { expect, it } from "vitest";
import { displayFinding } from "@/modules/review/lib/display-finding";
it("keeps the exact source location and explanation in review cards", () => {
  expect(
    displayFinding(
      "src/app/(auth)/[id]/page.tsx:42 (race condition, high): Check first: two jobs can run.",
    ),
  ).toEqual({
    file: "src/app/(auth)/[id]/page.tsx",
    line: "42",
    category: "race condition",
    severity: "high",
    explanation: "Check first: two jobs can run.",
  });
});
it("leaves ordinary prose and unsupported findings in Markdown", () => {
  for (const line of [
    "Check the tests",
    "index.ts:0 (logic, high): Invalid line",
    "index.ts:1 (logic, unknown): Unrated",
  ])
    expect(displayFinding(line)).toBeNull();
});
