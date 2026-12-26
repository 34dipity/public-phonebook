import assert from "node:assert/strict";
import { createHash, createPrivateKey, X509Certificate } from "node:crypto";
import { existsSync } from "node:fs";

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
