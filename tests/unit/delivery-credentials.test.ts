import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { isMap, isSeq, parse, parseDocument, type YAMLMap } from "yaml";
import { releaseEnvironments } from "../../tools/workflow-policy.ts";
import {
  scheduleSpecifications,
  workflowSchedule,
} from "../../tools/workflow-schedule.ts";

const test: (name: string, body: () => Promise<void>) => unknown = process.env
  .VITEST
  ? (await import("vitest")).test
  : (await import("node:test")).test;

test("version proposals and credential checks use the same GitHub App client ID", async () => {
  const client = "${{ vars.RELEASE_PLEASE_APP_CLIENT_ID }}";
  const key = "${{ steps.doppler.outputs.RELEASE_PLEASE_APP_PRIVATE_KEY }}";
  async function steps(file: string, job: string): Promise<readonly YAMLMap[]> {
    const source = await readFile(`.github/workflows/${file}.yml`, "utf8");
    const document = parseDocument(source);
    assert.deepEqual(document.errors, []);
    const sequence = document.getIn(["jobs", job, "steps"]);
    assert.ok(isSeq(sequence));
    return sequence.items.filter((step) => isMap(step));
  }
  const proposal = await steps("versions", "proposal");
  const token = proposal.find((step) => step.get("id") === "app");
  assert.ok(token);
  assert.equal(token.getIn(["with", "client-id"]), client);
  assert.equal(token.hasIn(["with", "app-id"]), false);
  assert.equal(token.getIn(["with", "private-key"]), key);
  assert.equal(token.getIn(["with", "repositories"]), "public-phonebook");
  assert.notEqual(
    token.get("uses"),
    "actions/create-github-app-token@fee1f7d63c2ff003460e3d139729b119787bc349",
  );

  const checks = await steps("delivery-credentials", "version");
  const check = checks.find((step) => step.hasIn(["env", "PRIVATE_KEY"]));
  assert.ok(check);
  assert.equal(check.getIn(["env", "APP_CLIENT_ID"]), client);
  assert.equal(check.getIn(["env", "PRIVATE_KEY"]), key);
  assert.match(String(check.get("run")), /test -n "\$APP_CLIENT_ID"/u);
});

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
