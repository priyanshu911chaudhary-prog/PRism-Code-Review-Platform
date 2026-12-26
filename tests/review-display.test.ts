import { expect, test } from "vitest";
import {
  contributionRange,
  demoContributionDate,
} from "../src/modules/dashboard/lib/contribution-dates";
import {
  coverageSchema,
  coverageSummary,
} from "../src/modules/review/lib/coverage";
import {
  indexFailure,
  indexNotice,
} from "../src/modules/repository/lib/index-status";

test("the calendar labels both years without shifting date-only values", () => {
  expect(
    contributionRange([{ date: "2025-12-31" }, { date: "2026-12-26" }]),
  ).toBe("Dec 31, 2025 – Dec 26, 2026");
  const now = new Date("2026-01-01T00:05:00Z");
  expect(demoContributionDate(now, 51, 6)).toBe("2026-01-01");
  expect(demoContributionDate(now, 51, 5)).toBe("2025-12-31");
  expect(contributionRange([])).toBe("");
});

test("scope distinguishes input sections from GitHub totals and accepts older data", () => {
  const coverage = {
    mode: "legacy",
    version: 1,
    input: "limited",
    changedFiles: 5,
    context: "included",
  };
  const old = coverageSummary(coverageSchema.parse(coverage));
  expect(old).not.toContain("file sections");
  const summary = coverageSummary(
    coverageSchema.parse({ ...coverage, diffSections: 3 }),
  );
  expect(summary).toContain("limited PR diff");
  expect(summary).toContain("3 file sections");
  expect(summary).toContain("5 changed files");
  expect(summary).not.toContain("not measured");
});

test("index failure notices use only known safe details", () => {
  expect(indexNotice(null)).toBeNull();
  expect(indexNotice(indexFailure({ statusCode: 429 }))).toContain(
    "rate or quota",
  );
  expect(indexNotice(indexFailure({ status: 403 }))).toContain("HTTP 403");
  expect(indexNotice("Index job reached its restart limit")).toContain(
    "restart limit",
  );
  expect(
    indexNotice(indexFailure(Error("Snapshot vectors are not yet visible"))),
  ).toContain("records");
  expect(indexNotice("private data from a provider")).not.toContain(
    "private data",
  );
  expect(indexFailure(Error("private data from a provider"))).toBe(
    "Job execution failed",
  );
});
