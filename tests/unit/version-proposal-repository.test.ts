import { expect, it } from "vitest";

it("opens version proposals in the repository of the current account", async () => {
  expect(await import("../../tools/version-proposals.ts")).toHaveProperty(
    "proposalRepository",
    { owner: "34dipity", repo: "public-phonebook" },
  );
});
