import { spawnSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { get } from "node:https";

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

export function checkLoopbackDataset(
  port: number,
  cert: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = get(
      `https://127.0.0.1:${port}/api/datasets`,
      { ca: cert, agent: false, rejectUnauthorized: true },
      (response) => {
        response.resume();
        if (response.statusCode === 200) resolve();
        else
          reject(
            new Error(`Dataset probe returned HTTP ${response.statusCode}`),
          );
      },
    );
    request.once("error", reject);
  });
}

export const previewReady =
  /"operation":"preview\.ready","spki":"(?<DIAL_PREVIEW_SPKI>[A-Za-z0-9+/]{43}=)"/u;

export function chromiumPreviewArgs(
  spki = process.env.DIAL_PREVIEW_SPKI,
): string[] {
  if (spki === undefined) return [];
  if (!/^[A-Za-z0-9+/]{43}=$/u.test(spki))
    throw new Error("Invalid preview certificate fingerprint");
  return [`--ignore-certificate-errors-spki-list=${spki}`];
}
