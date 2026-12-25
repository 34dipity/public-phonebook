import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const test: (name: string, body: () => Promise<void>) => unknown = process.env
  .VITEST
  ? (await import("vitest")).test
  : (await import("node:test")).test;

test("the Linux image pins supported Noble revisions of libc and jq", async () => {
  const source = await readFile("verification/linux/Dockerfile", "utf8");
  const install = source
    .split("\n")
    .find((line) => line.includes("apt-get install"));
  assert.ok(install);
  for (const [prefix, revision] of [
    ["libc6-dev=2.39-0ubuntu8.", 14],
    ["jq=1.7.1-3ubuntu0.24.04.", 4],
  ] as const) {
    const packages: readonly string[] = install
      .split(/\s+/u)
      .filter((entry) => entry.startsWith(prefix));
    assert.equal(packages.length, 1, prefix);
    const patch = packages[0]?.slice(prefix.length) ?? "";
    assert.match(patch, /^\d+$/u);
    assert.ok(
      Number(patch) >= revision,
      `Expected ${prefix}${revision} or later`,
    );
  }
});
