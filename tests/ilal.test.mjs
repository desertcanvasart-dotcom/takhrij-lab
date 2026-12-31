import { strict as assert } from "node:assert";
import {
  adapt,
  scan,
  variants,
  assess,
  locate,
  branches,
} from "../components/ilal/engine.ts";
const route = (id, chain, status, kind = "") => ({
  id,
  code: "x" + id,
  chain: chain.map((id) => ({ id, name: "مشترك" })),
  kind,
  status,
  wording: "",
  sources: [],
  text: true,
});
const a = route(301, [1, 5, 8], "مرفوع", "موصول"),
  b = route(78, [2, 5, 8], "موقوف", "مرسل");
const s = { routes: [a, b], points: [] };
assert(scan(s).some((f) => f.kind === "رفع"));
assert(scan(s).some((f) => f.kind === "وصل"));
assert.equal(branches(s.routes, 5).length, 2);
assert.equal(scan({ ...s, routes: [a, { ...b, excluded: true }] }).length, 0);
assert.equal(scan({ ...s, routes: [] }).length, 0);
assert.equal(scan({ ...s, routes: [a] }).length, 0);
assert(
  !scan({ ...s, routes: [a, route(78, [5, 8], "مرفوع")] }).some(
    (f) => f.kind === "وصل",
  ),
);
assert(locate(a, b).includes("تفرّع"));
assert(locate(a, a).includes("تطابق"));
assert(locate(a, route(1, [1, 7, 8], "")).includes("اختلف الشيخ"));
const point = {
  title: "اختبار",
  place: "متن",
  readings: [
    { route: a.code, presence: "أثبته", value: "لفظ" },
    { route: b.code, presence: "مختصر", value: "" },
  ],
};
for (let label of ["مختصر", "لم يُفحص", ""]) {
  point.readings[1].presence = label;
  assert.equal(variants(point, b), "");
  assert(!scan({ ...s, points: [point] }).some((f) => f.kind === "زيادة"));
}
point.readings[1].presence = "لم يذكره والنص كامل";
assert(scan({ ...s, points: [point] }).some((f) => f.kind === "زيادة"));
let c = {
  verified: true,
  incompatible: true,
  equal: false,
  stronger: true,
  grade: "ضعيف",
};
assert(assess(c).includes("النكارة"));
assert(assess({ ...c, grade: "مقبول" }).includes("الشذوذ"));
assert(assess({ ...c, stronger: false, equal: true }).includes("اضطراب"));
assert(!assess({ ...c, verified: false }).includes("النكارة"));
assert(!assess({ ...c, incompatible: false, equal: true }).includes("اضطراب"));
let d = adapt(
  {
    cluster: { id: 93 },
    routes: [{ id: 4, slug: "q" }],
    links: [
      { route_id: 4, narrator_id: 8, display_name: "س", position: 1 },
      { route_id: 4, narrator_id: 9, location_id: 15, position: 2 },
    ],
    variants: [],
    sources: [],
    critics: [],
    qarain: [],
  },
  { 8: { grade: "ثبت" } },
);
assert.equal(d.routes[0].chain.length, 1);
assert.equal(d.routes[0].chain[0].grade, "ثبت");
console.log("All ilal checks passed.");

import {
  readBook,
  chronology,
  geography,
  relevant,
  contrast,
} from "../components/ilal/research.ts";
const profile = {
  born: 175,
  died: 215,
  places: [{ place: "مكة", kind: "نسبة" }],
};
assert(
  chronology(profile, { ...profile, born: 120, died: 155 }).includes("تعارض"),
);
assert(chronology(profile, { ...profile, born: null }).includes("لا تكفي"));
assert(geography(profile, profile).includes("نسبة"));
const opinion = {
  label: "critic",
  source: "src",
  body: "note",
  teacher: 5,
  narrator: 1,
};
assert(relevant(opinion, a));
assert(!relevant(opinion, b));
assert(!relevant({ ...opinion, teacher: 8 }, a));
assert(!relevant({ ...opinion, route: b.id }, a));
assert(
  contrast(opinion, { ...opinion, body: "different", teacher: 6 }).includes(
    "مختلفا",
  ),
);
const book = {
  key: "one",
  entries: [{ title: "title", body: "body", source: "source" }],
};
assert.deepEqual(readBook(JSON.stringify(book), "one"), book.entries);
assert.throws(() => readBook(JSON.stringify(book), "two"));
assert.throws(() => readBook('{"key":"one","entries":[null]}', "one"));
console.log("Research checks passed.");

const { mergeNotes } = await import("../components/ilal/research.ts");
const original = { title: "بحث", body: "أصل", source: "كتاب" };
const first = { ...original, body: "أ" },
  second = { ...original, body: "ب" };
assert.deepEqual(mergeNotes([], [original], [original]), [original]);
assert.deepEqual(mergeNotes([original], [first], [second]), [second, first]);
assert.deepEqual(mergeNotes([original], [original], []), []);
assert.deepEqual(mergeNotes([original], [], [original, second]), [second]);
assert.deepEqual(mergeNotes([original], [first], []), [first]);
console.log("Notebook merge checks passed.");

const { investigation } = await import("../components/ilal/research.ts");
const investigate = (study, entries = []) =>
  investigation(study, scan(study), entries);
const caseData = { ...s, id: 991, evidence: [] };
const initial = investigate(caseData);
assert.equal(initial.done, 0);
assert.equal(initial.people.length, 4);
assert.equal(investigate({ ...caseData, routes: [] }).percent, null);
const issue = initial.issues[0].id;
const review = { ...original, review: { issue, state: "reviewed" } };
const roundtrip = readBook(
  JSON.stringify({ key: "sample", entries: [review] }),
  "sample",
);
assert.deepEqual(roundtrip, [review]);
assert.equal(investigate(caseData, roundtrip).done, 1);
assert.equal(investigate({ ...caseData, id: 992 }, roundtrip).done, 0);
assert.equal(
  investigate({ ...caseData, routes: [...s.routes].reverse() }, roundtrip).done,
  1,
);
assert.equal(
  investigate(
    {
      ...caseData,
      evidence: [{ label: "x", body: "y", source: "z", route: a.id }],
    },
    roundtrip,
  ).done,
  0,
);
assert.equal(
  investigate(
    {
      ...caseData,
      evidence: [{ label: "x", body: "y", source: "z", route: 5678 }],
    },
    roundtrip,
  ).done,
  1,
);
assert.equal(
  investigate(caseData, [review, { ...review, body: "other" }]).issues[0].state,
  "conflict",
);
assert.equal(
  investigate(caseData, [{ ...review, review: { issue, state: "deferred" } }])
    .done,
  0,
);
assert.throws(() =>
  readBook(
    JSON.stringify({ key: "sample", entries: [{ ...review, body: "" }] }),
    "sample",
  ),
);
console.log("Investigation dashboard checks passed.");
const contextual = investigation(caseData, scan(caseData), [], {
  profiles: { 1: { born: 190, died: 222 }, 5: { born: 90, died: 150 } },
  hearing: [
    { student: 1, teacher: 5, text: "matched" },
    { student: 5, teacher: 1, text: "reversed" },
  ],
});
assert(contextual.issues.some((i) => i.finding.title.includes("تواريخ")));
assert(contextual.issues[0].evidence.some((x) => x.e.body === "matched"));
assert(!contextual.issues[0].evidence.some((x) => x.e.body === "reversed"));
