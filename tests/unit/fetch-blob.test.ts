import assert from "node:assert/strict";
import { createRequire } from "node:module";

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
