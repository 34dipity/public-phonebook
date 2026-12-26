import assert from "node:assert/strict";
import { type SpawnSyncReturns, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const test: (name: string, body: () => void | Promise<void>) => unknown =
  process.env.VITEST
    ? (await import("vitest")).test
    : (await import("node:test")).test;

test("the offline workflow check exposes failures in the runner probe", () => {
  const check = readFileSync("tools/check.ts", "utf8");
  assert.ok(check.includes('requireCommand("arbitre", ["--no-online"])'));
  const probe = readFileSync(".github/workflows/runner-probe.yml", "utf8");
  const lint = (input: string): SpawnSyncReturns<string> =>
    spawnSync("arbitre", ["--no-online", "-"], { encoding: "utf8", input });
  const accepted = lint(probe);
  assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr);
  const rejected = lint(
    probe.replace(/ +shell: bash\n(?= +run: \|\n +find )/u, ""),
  );
  assert.equal(rejected.status, 1);
  assert.match(rejected.stdout + rejected.stderr, /pipeline-without-pipefail/u);
});

test("iOS receipts track the active workflow lint configuration", async () => {
  const { stageInputs, stageReads } = await import(
    "../../tools/stage-inputs.ts"
  );
  for (const stage of [stageInputs["ios-prove"], stageInputs["ios-check"]]) {
    assert.equal(stageReads(stage, ".github/arbitre.yaml"), true);
    assert.equal(stageReads(stage, ".github/actionlint.yaml"), false);
  }
});
