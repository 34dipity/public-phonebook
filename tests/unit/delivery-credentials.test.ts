import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { parse } from "yaml";
import { releaseEnvironments } from "../../tools/workflow-policy.ts";
import {
  scheduleSpecifications,
  workflowSchedule,
} from "../../tools/workflow-schedule.ts";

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

test("the app requests credentials only for active delivery operations", async () => {
  const workflows = ".github/workflows";
  const names = await readdir(workflows);
  const retired =
    /(?:operations[-_](?:preview|apply)|BETTER_STACK_|CLOUDFLARE_ALERT_EMAIL|cloudflare-alerts|monitors-(?:preview|apply))/u;
  for (const name of names.filter((file) => /\.ya?ml$/u.test(file))) {
    const source = await readFile(`${workflows}/${name}`, "utf8");
    assert.doesNotMatch(source, retired, name);
  }
  for (const environment of releaseEnvironments)
    assert.doesNotMatch(environment, retired);
  const source = await readFile(
    `${workflows}/delivery-credentials.yml`,
    "utf8",
  );
  const schedule = workflowSchedule(parse(source));
  assert.deepEqual(schedule.inputs.target, [
    "version-preparation",
    "testflight-signing",
    "testflight-upload",
  ]);
  assert.deepEqual(
    schedule.jobs.map(({ id }) => id),
    ["context", "version", "signing", "upload"],
  );
});

test("delivery scripts omit notification and monitor clients", async () => {
  const retired =
    /(?:["']alerting["'],\s*["']policies["']|alerting\/v3\/policies|incidents\.betterstack\.com|BETTER_STACK_|CLOUDFLARE_ALERT_EMAIL)/u;
  for (const directory of ["tools", "infrastructure/cloudflare/src"]) {
    for (const name of await readdir(directory)) {
      if (!name.endsWith(".ts")) continue;
      const file = `${directory}/${name}`;
      assert.doesNotMatch(await readFile(file, "utf8"), retired, file);
    }
  }
});
