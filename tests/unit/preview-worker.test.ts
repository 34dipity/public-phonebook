import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { builtWorkerConfig } from "../../tools/worker-settings.ts";

const test: (name: string, body: () => void | Promise<void>) => unknown =
  process.env.VITEST
    ? (await import("vitest")).test
    : (await import("node:test")).test;

test("performance measurements hash the single search script in the web preview", async () => {
  const { searchWorkerDigest } = await import(
    "../../tools/search-performance.ts"
  );
  assert.equal(typeof searchWorkerDigest, "function");
  const root = await mkdtemp(join(tmpdir(), "preview-script-"));
  const assets = join(root, dirname(builtWorkerConfig), "assets", "assets");
  try {
    await mkdir(assets, { recursive: true });
    await writeFile(join(assets, "main.js"), "app");
    await assert.rejects(searchWorkerDigest(root), /one built search Worker/u);
    await writeFile(join(assets, "local-search-worker-Ab_1.js"), "worker");
    assert.equal(
      await searchWorkerDigest(root),
      createHash("sha256").update("worker").digest("hex"),
    );
    await writeFile(join(assets, "local-search-worker-X.js"), "extra");
    await assert.rejects(searchWorkerDigest(root), /one built search Worker/u);
  } finally {
    await rm(root, { recursive: true });
  }
});

test("Chromium performance runs trust the preview key without ignoring other errors", async () => {
  const { performanceTls } = await import("../../tools/search-performance.ts");
  const { loopbackCertificate } = await import("../../tools/loopback-tls.ts");
  assert.equal(typeof performanceTls, "function");
  const { spki } = loopbackCertificate();
  assert.deepEqual(performanceTls("chromium", spki), {
    args: [`--ignore-certificate-errors-spki-list=${spki}`],
    ignoreHTTPSErrors: false,
  });
  assert.throws(() => performanceTls("chromium", ""));
  assert.deepEqual(performanceTls("webkit", spki), {
    ignoreHTTPSErrors: true,
  });
});
