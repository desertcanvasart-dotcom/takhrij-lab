import test from "node:test";
import assert from "node:assert/strict";
import { matchesRoute } from "../lib/routeFilters.ts";
import { presetFor, resolveTool, destination } from "../app/spaces.ts";
const rows = ["مرفوع", "موقوف", "مرفوع", null, "مرسل"].map((status, i) => ({
  slug: "x" + i,
  status,
  hasText: i % 2 === 0,
  nids: [i, 8],
  ph: { [i]: ["عن"], 8: ["سمعت"] },
  usable: i === 2 ? "لا يُستشهد به" : null,
}));
const pick = (options) =>
  rows
    .filter((r) =>
      matchesRoute(r, {
        st: [],
        text: "all",
        mode: "in",
        nar: "",
        sig: "",
        hideWeak: false,
        ...options,
      }),
    )
    .map((r) => r.slug);
test("Overview cards use positive status and source filters", () => {
  for (const [anchor, expected] of Object.entries({
    "matrix-all": pick({}),
    "matrix-marfu": ["x0", "x2"],
    "matrix-mawquf": ["x1"],
    "routes-text": ["x0", "x2", "x4"],
  })) {
    const { tool, status, text } = presetFor(anchor);
    assert.equal(resolveTool(anchor), tool);
    assert.deepEqual(pick({ st: status ? [status] : [], text }), expected);
  }
  assert.deepEqual(pick({ st: ["موقوف", "مرسل", "—"] }), ["x1", "x3", "x4"]);
  assert.deepEqual(pick({ st: ["موقوف"], text: "yes" }), []);
  assert.deepEqual(pick({ hideWeak: true, st: ["مرفوع"] }), ["x0"]);
  assert.deepEqual(pick({ nar: 1, sig: "سمعت" }), []);
  assert.deepEqual(pick({ nar: 1, sig: "عن" }), ["x1"]);
  assert.deepEqual(pick({ nar: 1, mode: "out", text: "no" }), ["x3"]);
});
test("Only the selected report inherits an explicit route", () => {
  assert.equal(destination("report", 41, 83), "/hadith/41/report?route=83");
  assert.equal(destination("report", 41, -1), "/hadith/41/report");
  assert.equal(destination("audit", 41, 83), "/hadith/41/audit");
  assert.equal(destination("report", undefined, 83), "");
});
