import assert from "node:assert/strict";
import {
  balance,
  decisionGaps,
  researchData,
} from "../components/ilal/research.ts";
import { adapt, scan } from "../components/ilal/engine.ts";
const route = (id, status, ids) => ({
  id,
  cluster: 781,
  code: "x" + id,
  chain: ids.map((id) => ({ id, name: "n" + id })),
  status,
  wording: "",
  kind: "",
  naming: "",
  note: "",
  text: false,
  sources: [],
});
const a = route(9, "مرفوع", [1, 3, 5]),
  b = route(12, "موقوف", [2, 3, 5]),
  copy = route(24, "مرفوع", [1, 3, 5]),
  same = route(35, "موقوف", [1, 3, 5]);
const study = {
  id: 781,
  routes: [a, b, copy, same, { ...copy, id: 899, excluded: true }],
  points: [],
  evidence: [
    { label: "خاص", body: "نص", source: "أصل", narrator: 1, teacher: 3 },
    { label: "عام", body: "معلومة", source: "كتاب" },
    { label: "خارج النطاق", body: "نص", source: "أصل", route: 24 },
    { label: "خطأ", body: "نص", source: "آخر", narrator: 3, teacher: 1 },
    { label: "مدار آخر", body: "نص", cluster: 772, source: "سجل" },
  ],
};
const context = researchData(
  [],
  [],
  [
    { student_id: 1, teacher_id: 3, hearing: "ثبت", source: "بيان" },
    { student_id: 3, teacher_id: 1, hearing: "عكسي" },
  ],
  [{ student_id: 2, narrator_id: 3, timing: "قبل", source: "مرجع" }],
);
const finding = scan(study)[0];
const m = balance(study, context, a, b, finding);
assert.equal(m.sides[0].members.length, 2);
assert.equal(m.sides[0].signatures.size, 1);
assert.equal(m.shared.length, 1);
assert.equal(m.items.length, 4);
assert.equal(m.items.find((x) => x.title.startsWith("خاص")).scope, "x9");
assert.equal(m.items.find((x) => x.title === "عام").scope, "سياق عام");
assert.equal(m.items.find((x) => x.source === "مرجع").scope, "x12");
assert.equal(m.items.find((x) => x.source === "بيان").scope, "x9");
assert.equal(balance(study, context, a, copy, finding).comparable, false);
assert.equal(
  balance(study, context, a, route(444, "", []), finding).comparable,
  false,
);
assert.equal(
  balance(study, context, b, a, finding).items.find((x) =>
    x.title.startsWith("خاص"),
  ).scope,
  "x9",
);
const input = {
  decision: "ترجيح",
  strong: "first",
  verified: true,
  comparable: true,
  equal: false,
  incompatible: true,
  source: "",
  note: "تعليل",
  answer: "جواب",
  chosen: [{ direction: "first", item: m.items[0], reason: "دلالة" }],
};
assert.deepEqual(decisionGaps(input), []);
for (const bad of [
  { strong: "" },
  { strong: "second" },
  { verified: false },
  { comparable: false },
  { equal: true },
  { answer: " " },
  { note: " " },
  { chosen: [] },
  { chosen: [{ ...input.chosen[0], reason: "" }] },
  { decision: "جمع" },
])
  assert(decisionGaps({ ...input, ...bad }).length);
assert.deepEqual(
  decisionGaps({
    ...input,
    decision: "توقف",
    strong: "",
    chosen: [],
    answer: "",
    verified: false,
    source: "أصل",
  }),
  [],
);
const src = {
  route_id: 9,
  work: "كتاب",
  transcriptions: [
    { id: 33, matn: "نص الشاهد" },
    { id: 34, raw: "سند" },
  ],
};
const adapted = adapt({
  cluster: { id: 781 },
  routes: [{ id: 9 }],
  links: [],
  sources: [src, { ...src, superseded: true }],
  critics: [],
  qarain: [],
  variants: [],
});
assert.equal(adapted.routes[0].matns.length, 1);
assert.equal(adapted.routes[0].matns[0].source, "كتاب");
console.log(
  "Weighing scope, chain overlap, evidence and decision gates passed",
);
const pivot = m.branches.find((b) => b.teacher.id === 3);
assert.equal(pivot.groups[0].size, 1);
assert.equal(pivot.groups[1].size, 2);
assert.deepEqual(pivot.common, [1]);
assert.deepEqual(pivot.groups[0].get(1).codes, ["x9", "x24"]);
