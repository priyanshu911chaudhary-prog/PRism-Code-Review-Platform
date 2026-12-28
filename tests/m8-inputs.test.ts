import { beforeAll, afterAll, expect, test, vi } from "vitest";
import { startDatabase } from "./helpers/postgres";
import {
  pagination,
  connection,
  repositoryId,
} from "../src/modules/repository/lib/inputs";
vi.mock("server-only", () => ({}));
let database: Awaited<ReturnType<typeof startDatabase>>;
let repositories: typeof import("../src/modules/repository/actions");
let settings: typeof import("../src/modules/settings/actions");
beforeAll(async () => {
  database = await startDatabase();
  vi.doMock("@/env", () => ({ env: {} }));
  vi.doMock("@/lib/auth", () => ({
    auth: {
      api: {
        getSession: vi.fn(() => {
          throw Error("validation should short-circuit");
        }),
      },
    },
  }));
  vi.doMock("@/lib/db", () => ({ default: database.db }));
  repositories = await import("../src/modules/repository/actions");
  settings = await import("../src/modules/settings/actions");
});
afterAll(async () => {
  await database?.stop();
});
test("M8 rejects unsafe integer, excessive page size and malformed repository identifiers", async () => {
  expect(pagination.safeParse([0, 10]).success).toBe(false);
  expect(pagination.safeParse([1, 101]).success).toBe(false);
  expect(
    connection.safeParse(["a", "b", Number.MAX_SAFE_INTEGER + 1]).success,
  ).toBe(false);
  expect(connection.safeParse(["a/b", "name", 2]).success).toBe(false);
  expect(repositoryId.safeParse("x".repeat(200)).success).toBe(false);
  const { fetchRepositories, connectRepository } = repositories;
  const { disconnectRepository } = settings;
  for (const result of await Promise.all([
    fetchRepositories(-1, 5),
    connectRepository("bad/path", "repo", 1),
    disconnectRepository(""),
  ])) {
    expect(result).toEqual({
      status: 400,
      success: false,
      message: "Invalid repository request.",
    });
  }
  expect(await database.db.repository.count()).toBe(0);
});
