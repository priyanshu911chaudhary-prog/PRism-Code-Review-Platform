import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const directory = join(process.cwd(), "src", "__fixtures__", "polar");
const local = (existsSync(directory) ? readdirSync(directory) : [])
  .filter((file) => file.endsWith(".json"))
  .sort()
  .map((file) => join(directory, file));

// This sanitized sandbox delivery is required. Missing it must fail CI.
export const captures = [
  join(process.cwd(), "tests", "fixtures", "polar", "subscription-active.json"),
  ...local,
].map((path) => {
  const file = relative(process.cwd(), path);
  const raw = readFileSync(path, "utf8");
  const payload = JSON.parse(raw) as {
    type: string;
    timestamp: string;
    data: {
      id: string;
      customer_id?: string;
      product_id?: string;
      external_id?: string;
    };
  };
  if (
    !payload.type ||
    !payload.data?.id ||
    !Number.isFinite(Date.parse(payload.timestamp))
  )
    throw new Error("Invalid Polar capture: " + file);
  return { file, raw, payload };
});
