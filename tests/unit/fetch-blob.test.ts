import assert from "node:assert/strict";
import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { blobFrom } from "fetch-blob/from.js";

const test: (name: string, body: () => void | Promise<void>) => unknown =
  process.env.VITEST
    ? (await import("vitest")).test
    : (await import("node:test")).test;

test("the file reader adapter exports the native DOMException constructor", () => {
  const require = createRequire(import.meta.url);
  assert.doesNotThrow(() => {
    assert.equal(
      require("../../tools/native-dom-exception/index.cjs"),
      DOMException,
    );
  });
});

test("file blobs report native errors without the deprecated polyfill", async () => {
  const root = await mkdtemp(join(tmpdir(), "phonebook-blob-"));
  try {
    const file = join(root, "source.txt");
    await writeFile(file, "first");
    await utimes(file, 1, 1);
    const blob = await blobFrom(file);
    assert.equal(await blob.text(), "first");
    await writeFile(file, "later");
    await utimes(file, 2, 2);
    await assert.rejects(
      blob.text(),
      (error: unknown) =>
        error instanceof DOMException && error.name === "NotReadableError",
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
  const fromBlob = createRequire(import.meta.resolve("fetch-blob/from.js"));
  assert.equal(
    fromBlob.resolve("node-domexception"),
    resolve("tools/native-dom-exception/index.cjs"),
  );
});
