import test from "node:test";
import assert from "node:assert/strict";
import { zoomStep, viewport, toggleBranch } from "../lib/viewer.ts";
test("Zoom stepping preserves the fit range and respects limits", () => {
  assert.equal(zoomStep(0.15, 1), 0.25);
  assert.equal(zoomStep(1, -1), 0.8);
  assert.equal(zoomStep(1, 1), 1.25);
  assert.equal(zoomStep(3, 1), 3);
  assert.equal(zoomStep(0.25, -1), 0.25);
});
test("Minimap bounds stay within the drawing even during overscroll", () => {
  assert.deepEqual(viewport(-10, 100, 400), { offset: 0, fraction: 0.25 });
  assert.deepEqual(viewport(500, 100, 400), { offset: 0.75, fraction: 0.25 });
  assert.deepEqual(viewport(0, 500, 400), { offset: 0, fraction: 1 });
  assert.deepEqual(viewport(0, 0, 0), { offset: 0, fraction: 1 });
});
test("Folding one path leaves the same narrator in a different path visible", () => {
  const first = toggleBranch(new Set(), "/1/2");
  const both = toggleBranch(first, "/3/2");
  assert.deepEqual([...first], ["/1/2"]);
  assert.deepEqual([...toggleBranch(both, "/1/2")], ["/3/2"]);
});
