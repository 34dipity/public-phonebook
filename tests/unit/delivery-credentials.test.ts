import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { scheduleSpecifications } from "../../tools/workflow-schedule.ts";

const test: (name: string, body: () => Promise<void>) => unknown = process.env
  .VITEST
  ? (await import("vitest")).test
  : (await import("node:test")).test;

test("the app exposes no notification or uptime operation", async () => {
  const workflows = ".github/workflows";
  const names = await readdir(workflows);
  assert.ok(!names.includes("operations.yml"));
  assert.ok(!("operations.yml" in scheduleSpecifications));
  const recipes = await readFile("justfile", "utf8");
  assert.doesNotMatch(recipes, /^(?:monitors|cloudflare-alerts)\b/mu);
});
