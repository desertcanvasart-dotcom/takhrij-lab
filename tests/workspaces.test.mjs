import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { spaces, resolveTool, destination, toolSpace } from "../app/spaces.ts";

test("Every research tool has one workspace and a mounted pane", () => {
  assert.equal(new Set(spaces.map((s) => s.id)).size, 7);
  const tools = spaces.flatMap((s) => s.tools.map(([id]) => id));
  assert.equal(tools.length, 29);
  assert.equal(new Set(tools).size, tools.length);
  const source = (path) =>
    readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const page = source("app/madar/[id]/page.tsx");
  const nested = source("components/ilal/Ilal.tsx");
  const panes = (text) =>
    [...text.matchAll(/<Pane\s+tools="([^"]+)"/g)].flatMap((m) =>
      m[1].split(" "),
    );
  assert.deepEqual(new Set(panes(page)), new Set(tools));
  for (const id of panes(nested)) assert.ok(tools.includes(id), id);
  for (const space of spaces)
    for (const [id] of space.tools) {
      assert.equal(resolveTool(id), id);
      assert.equal(toolSpace(id), space);
    }
});
test("Legacy bookmarks and route links", () => {
  for (const [anchor, id] of Object.entries({
    ilal: "investigation",
    balance: "investigate-pair",
    "proof-23": "assistant",
    "at-17": "atlas",
    unknown: "overview",
  }))
    assert.equal(resolveTool(anchor), id);
  assert.equal(resolveTool("r35", true), "routes");
});
test("Links preserve the current study where supported", () => {
  for (const id of [1, 29, 157]) {
    for (const link of ["audit", "report"]) {
      assert.equal(destination(link), "");
      assert.equal(destination(link, id), "/hadith/" + id + "/" + link);
    }
    for (const link of ["/critics", "/patterns", "/assistant"])
      assert.equal(destination(link, id), link + "?hadith=" + id);
    assert.equal(destination("/library", id), "/library");
  }
});
