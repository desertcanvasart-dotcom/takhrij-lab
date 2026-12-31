import assert from "node:assert/strict";
import { diff, phraseHits, tokenize, readings } from "../lib/diff.ts";
const a = "قَالَ، لا يَفْعَلُ";
const b = "قال يفعل";
const comparison = diff(a, b);
assert.equal(comparison.left.map((t) => t.t).join(""), a);
assert.equal(comparison.right.map((t) => t.t).join(""), b);
assert.equal(comparison.aligned, 2);
assert.equal(comparison.changes.filter((c) => c.kind === "only")[0].left, "لا");
assert.equal(comparison.changes.filter((c) => c.kind === "spelling").length, 2);
assert.equal(diff("وكتب", "كتب").aligned, 0);
assert.equal(diff("الرجل", "رجل").aligned, 0);
assert.equal(diff("أن", "ان").aligned, 0);
assert.equal(diff("أن", "ان", "alef").aligned, 1);
assert.equal(diff("قَالَ", "قال", "exact").aligned, 0);
assert.equal(
  diff("في في في", "في").left.filter((t) => t.k === "only").length,
  2,
);
assert.equal(
  diff("قال نعم", "نعم قال").left.filter((t) => t.k === "moved").length,
  1,
);
assert.equal(diff("قال نعم", "قال لا").changes[0].kind, "replacement");
assert.equal(diff("  ", "هو"), null);
assert.equal(diff("في ".repeat(2000), "في ".repeat(2000)), null);
const hits = (a, b) =>
  phraseHits(tokenize(a, "plain"), tokenize(b, "plain")).size;
assert.equal(hits("قَالَ، لا لا لا", "لا لا"), 3);
assert.equal(hits("من قال لا", "من لا"), 0);
assert.equal(hits("مالك", "مال"), 0);
assert.equal(hits("قَالَ، لا", "قال لا"), 2);
const routes = [{ id: 575, slug: "z", wording: "صياغة", status: null }];
const s = {
  route_id: 575,
  location_id: 10,
  work: "مصدر",
  transcriptions: [
    { id: 1, raw: "سند ومتن", matn: "متن" },
    { id: 2, raw: "نص", matn: null },
  ],
};
const rows = readings(routes, [
  s,
  { ...s, superseded: true },
  { ...s, route_id: 1 },
]);
assert.equal(rows.length, 3);
assert.equal(rows[0].summary, true);
assert.equal(rows[2].matn, "");
assert.equal(rows[2].raw, "نص");
assert.equal(rows[1].label, "مصدر · شاهد 1");
assert.deepEqual(readings([], []), []);
console.log("Matn checks passed");
const { tracePeople } = await import("../lib/diff.ts");
const person = {
  route_id: 575,
  location_id: null,
  narrator_id: 111,
  display_name: "راو",
};
const people = tracePeople(
  [
    person,
    person,
    { ...person, route_id: 665 },
    { ...person, narrator_id: 999, location_id: 1 },
  ],
  [...rows, { route: 665 }],
  rows,
);
assert.equal(people.length, 1);
assert.equal(people[0][1].matched.size, 1);
assert.equal(people[0][1].routes.size, 2);
