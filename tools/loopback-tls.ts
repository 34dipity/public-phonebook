import { spawnSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";

interface LoopbackCertificate {
  readonly key: string;
  readonly cert: string;
  readonly spki: string;
}

export function loopbackCertificate(): LoopbackCertificate {
  const result = spawnSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=127.0.0.1",
      "-addext",
      "subjectAltName=IP:127.0.0.1",
      "-keyout",
      "-",
      "-out",
      "-",
    ],
    { encoding: "utf8" },
  );
  if (result.status !== 0)
    throw new Error("OpenSSL could not issue the loopback certificate");
  const boundary = result.stdout.indexOf("-----BEGIN CERTIFICATE-----");
  if (boundary <= 0) throw new Error("Missing loopback certificate");
  const key = result.stdout.slice(0, boundary);
  const cert = result.stdout.slice(boundary);
  const der = new X509Certificate(cert).publicKey.export({
    format: "der",
    type: "spki",
  });
  const spki = createHash("sha256").update(der).digest("base64");
  return { key, cert, spki };
}
