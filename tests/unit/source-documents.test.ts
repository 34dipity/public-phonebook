import assert from "node:assert/strict";
import {
  type ListedObject,
  r2ControlStore,
} from "@public-phonebook/cloudflare/control-store";

const test: (name: string, body: () => void | Promise<void>) => unknown =
  process.env.VITEST
    ? (await import("vitest")).test
    : (await import("node:test")).test;

test("R2 listings require one complete document with unambiguous fields", async () => {
  const fields =
    "<Name>dial-control</Name><IsTruncated>false</IsTruncated><KeyCount>0</KeyCount>";
  const page = `<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">${fields}</ListBucketResult>`;
  const list = (xml: string): Promise<readonly ListedObject[]> =>
    r2ControlStore({
      endpoint: new URL("https://storage.invalid"),
      bucket: "dial-control",
      accessKeyId: "fixture",
      secretAccessKey: "fixture",
      fetch: async () => new Response(xml),
    }).list();
  assert.deepEqual(await list(page), []);
  for (const invalid of [
    `<envelope>${page}</envelope>`,
    `<ListBucketResult>${fields}<KeyCount/></ListBucketResult>`,
    `<ListBucketResult>${fields}`,
  ])
    await assert.rejects(list(invalid), /Incomplete R2 listing/);
});
