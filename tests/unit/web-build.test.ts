import assert from "node:assert/strict";
import { loadConfigFromFile } from "vite";

const test: (name: string, body: () => Promise<void>) => unknown = process.env
  .VITEST
  ? (await import("vitest")).test
  : (await import("node:test")).test;

test("the browser build groups the React runtime without application modules", async () => {
  const loaded = await loadConfigFromFile(
    { command: "build", mode: "production" },
    "apps/web/vite.config.ts",
  );
  const client = loaded?.config.environments?.client?.build;
  const output = client?.rolldownOptions?.output;
  assert.ok(output && !Array.isArray(output));
  const split = output.codeSplitting;
  assert.ok(split && typeof split === "object");
  const react = split.groups?.find((group) => group.name === "react");
  assert.ok(react?.test instanceof RegExp);
  for (const module of ["react", "react-dom", "scheduler"]) {
    assert.match(`/web/node_modules/${module}/index.js`, react.test);
    assert.match(`C:\\web\\node_modules\\${module}\\index.js`, react.test);
  }
  assert.doesNotMatch("/web/src/react/index.ts", react.test);
  assert.doesNotMatch("/web/node_modules/react-router/index.js", react.test);
  assert.equal(react.includeDependenciesRecursively, false);
});
