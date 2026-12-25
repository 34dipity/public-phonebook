import assert from "node:assert/strict";
import {
  type ListedObject,
  r2ControlStore,
} from "@public-phonebook/cloudflare/control-store";
import * as sources from "@public-phonebook/data/collection/read-tables";

const test: (name: string, body: () => void | Promise<void>) => unknown =
  process.env.VITEST
    ? (await import("vitest")).test
    : (await import("node:test")).test;

const list = (xml: string): Promise<readonly ListedObject[]> =>
  r2ControlStore({
    endpoint: new URL("https://storage.invalid"),
    bucket: "dial-control",
    accessKeyId: "fixture",
    secretAccessKey: "fixture",
    fetch: async () => new Response(xml),
  }).list();

test("R2 listings require one complete document with unambiguous fields", async () => {
  const fields =
    "<Name>dial-control</Name><IsTruncated>false</IsTruncated><KeyCount>0</KeyCount>";
  const page = `<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">${fields}</ListBucketResult>`;
  assert.deepEqual(await list(page), []);
  for (const invalid of [
    `<envelope>${page}</envelope>`,
    `<ListBucketResult>${fields}<KeyCount/></ListBucketResult>`,
    `<ListBucketResult>${fields}`,
  ])
    await assert.rejects(list(invalid), /Incomplete R2 listing/);
});

test("directory selectors skip inert template rows and preserve labeled records", () => {
  const page = `<template><table><tr><th>unused<td>0</table></template>
    <h2>Directory</h2><section><table><tr><th>Office<td>North<br>Wing</table></section>
    <table class="jurisdictiontable"><tr><th>School<th>Phone<tr><td>A<td>1</table>
    <script>document.body.replaceChildren()</script>`;
  assert.equal(sources.readHtmlTables(page).length, 2);
  assert.deepEqual(
    sources.readHtmlTables(page, "table.jurisdictiontable"),
    sources.readHtmlTables(page, "table:has(tr > th + th)"),
  );
  const definitions = "table:has(tr > th + td):not(:has(tr > th + th))";
  assert.deepEqual(sources.readHtmlTables(page, definitions, "definition"), [
    {
      name: "Directory",
      rows: [
        ["名称", "Office"],
        ["Directory", "North\nWing"],
      ],
    },
  ]);
  assert.deepEqual(
    sources.readHtmlTables(page, "table:has(tr > th + th)")[0]?.rows,
    [
      ["School", "Phone"],
      ["A", "1"],
    ],
  );
});

test("collection and inspection share inert source links and image labels", () => {
  assert.equal(typeof sources.readSourceLinks, "function");
  const html = `<a href="/index.html"> Directory </a><a href="archive.xlsx"><img alt="Workbook"></a>
    <a href=""></a><a>Incomplete</a><template><a href="unused">Hidden</a></template>
    <a href="?a=1&amp;b=2">A <span>and</span> B</a>`;
  assert.deepEqual(sources.readSourceLinks(html), [
    { href: "/index.html", label: "Directory" },
    { href: "archive.xlsx", label: "Workbook" },
    { href: "?a=1&b=2", label: "A and B" },
  ]);
});

test("R2 object fields belong to a storage listing in the S3 namespace", async () => {
  const uri = "http://s3.amazonaws.com/doc/2006-03-01/";
  const xml = `<ListBucketResult xmlns="${uri}"><Name>dial-control</Name><IsTruncated>false</IsTruncated>
 <KeyCount>1</KeyCount><Contents><Key>data/A&amp;B</Key><Size>42</Size></Contents></ListBucketResult>`;
  assert.deepEqual(await list(xml), [{ key: "data/A&B", bytes: 42 }]);
  for (const bad of [
    xml.replace(uri, "urn:other"),
    xml.replace("<Contents>", '<Contents xmlns="">'),
    xml.replace("<Key>", '<Key xmlns="">'),
    xml.replace("42", "<number>42</number>"),
    `<!DOCTYPE ListBucketResult>${xml}`,
  ])
    await assert.rejects(list(bad), /Incomplete R2 listing/);
});
