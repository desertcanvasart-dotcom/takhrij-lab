import assert from "node:assert/strict";
import {
  identity,
  indexContexts,
  peerContexts,
  dossier,
  terminology,
  updates,
  methodGroups,
} from "../lib/criticMethods.ts";
const r = {
  id: 1,
  critic: "أ",
  critic_id: 11,
  body: "ثِقَةٌ إلا في شيخه",
  kind: "راو",
  subject: 7,
  teacher: null,
  basis: null,
  verdict: null,
  work: "كتاب",
  location: 9,
  hadith: null,
};
const same = { ...r, id: 2, critic: "كنية أخرى", location: 10 };
const other = { ...r, id: 3, critic_id: 12, body: "ضعيف" };
const direct = {
  ...r,
  id: 4,
  kind: "حديث",
  hadith: 903,
  subject: 903,
  body: "لا يصح",
};
const bad = [
  { ...r, id: 5, researcher: true },
  { ...r, id: 6, critic_id: null, critic: "غير محدد" },
];
const scoped = { ...other, id: 7, teacher: 6 };
const rows = [r, same, other, direct, ...bad, scoped];
const link = { statement_id: 1, hadith_id: 903, cluster_id: 2 };
const idx = indexContexts(rows, [
  link,
  link,
  { ...link, cluster_id: 7 },
  { ...link, hadith_id: 904 },
  { ...link, statement_id: 4 },
]);
assert.equal(idx.get(1).length, 3);
assert.equal(idx.get(4).length, 1);
assert.equal(idx.get(4)[0].direct, true);
assert.equal(identity(r), identity(same));
assert.notEqual(identity(r), identity(other));
const p = dossier([r, same, direct, ...bad], idx);
assert.equal(p.distinct, 2);
assert.equal(p.contexts.size, 2);
assert.equal(p.contexts.get(903).indirect.size, 1);
assert.equal(p.contexts.get(903).direct.size, 1);
assert.equal(p.sources[0][1].length, 3);
assert.deepEqual(
  peerContexts([r, same], rows)[0].other.map((s) => s.id),
  [3],
);
assert.deepEqual(methodGroups(bad), []);
const term = terminology([r, same, ...bad]).find((t) => t.term === "ثقة");
assert.equal(term.hits.length, 2);
assert.equal(term.subjects, 1);
assert.equal(term.qualified.length, 2);
assert.equal(term.locations, 2);
assert.deepEqual(
  updates({ 1: "aa", 2: "bb", 3: "cc" }, { 1: "aa", 2: "xx", 4: "dd" }),
  { added: ["4"], changed: ["2"], missing: ["3"] },
);
console.log(
  "Cumulative profiles, source breadth, scoped comparisons, exclusions and changes passed",
);
