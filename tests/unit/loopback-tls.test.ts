import assert from "node:assert/strict";
import { createHash, createPrivateKey, X509Certificate } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { createServer } from "node:https";

const test: (name: string, body: () => void | Promise<void>) => unknown =
  process.env.VITEST
    ? (await import("vitest")).test
    : (await import("node:test")).test;

test("each Worker preview has a distinct loopback certificate and public key", async () => {
  assert.ok(existsSync("tools/loopback-tls.ts"));
  const { loopbackCertificate } = await import("../../tools/loopback-tls.ts");
  const first = loopbackCertificate();
  const second = loopbackCertificate();
  const certificate = new X509Certificate(first.cert);
  assert.equal(certificate.checkIP("127.0.0.1"), "127.0.0.1");
  assert.equal(certificate.checkIP("127.0.0.2"), undefined);
  assert.ok(certificate.checkPrivateKey(createPrivateKey(first.key)));
  assert.ok(!certificate.checkPrivateKey(createPrivateKey(second.key)));
  const publicKey = certificate.publicKey.export({
    type: "spki",
    format: "der",
  });
  assert.equal(
    first.spki,
    createHash("sha256").update(publicKey).digest("base64"),
  );
  assert.notEqual(first.spki, second.spki);
});

test("preview readiness requires the matching certificate and an available dataset", async () => {
  const { loopbackCertificate, checkLoopbackDataset } = await import(
    "../../tools/loopback-tls.ts"
  );
  assert.equal(typeof checkLoopbackDataset, "function");
  const identity = loopbackCertificate();
  let status = 200;
  const server = createServer(identity, (request, response) => {
    response.writeHead(request.url === "/api/datasets" ? status : 404).end();
  });
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    await checkLoopbackDataset(address.port, identity.cert);
    await assert.rejects(
      checkLoopbackDataset(address.port, loopbackCertificate().cert),
    );
    status = 503;
    await assert.rejects(
      checkLoopbackDataset(address.port, identity.cert),
      /503/,
    );
  } finally {
    server.close();
  }
});

test("both browser suites wait for the verified Worker before trusting its public key", async () => {
  const { loopbackCertificate, chromiumPreviewArgs } = await import(
    "../../tools/loopback-tls.ts"
  );
  const { spki } = loopbackCertificate();
  const ready = JSON.stringify({ operation: "preview.ready", spki });
  const configurations = [
    (await import("../../playwright.check.config.ts")).default,
    (await import("../../playwright.config.ts")).default,
  ];
  for (const config of configurations) {
    const server = config.webServer;
    assert.ok(server && !Array.isArray(server));
    assert.match(server.command, /--browser-test\b/u);
    assert.equal(server.reuseExistingServer, false);
    assert.equal(server.url, undefined);
    const match = server.wait?.stdout;
    assert.ok(match);
    assert.equal(match.exec(ready)?.groups?.DIAL_PREVIEW_SPKI, spki);
    assert.ok(!match.test(ready.replace("preview.ready", "preview.starting")));
    assert.ok(!match.test(ready.replace(spki, "invalid")));
  }
  assert.deepEqual(chromiumPreviewArgs(spki), [
    `--ignore-certificate-errors-spki-list=${spki}`,
  ]);
  assert.throws(() => chromiumPreviewArgs(`${spki},${spki}`));
});
