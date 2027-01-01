import assert from "node:assert/strict";
import { audit } from "../components/ilal/auditRules.ts";
const r = {
  id: 10,
  code: "r10",
  chain: [
    { id: 6, name: "أ" },
    { id: 7, name: "ب" },
  ],
  sources: ["مرجع"],
  matns: [{ id: 1, source: "مرجع", text: "ورد هذا اللفظ" }],
  status: "موقوف",
  kind: "مسندة",
};
const s = { id: 108, hadith: 303, routes: [r], evidence: [], points: [] };
const h = { student: 6, teacher: 7, heard: "ثبت", source: "كتاب" };
const c = { profiles: {}, hearing: [h] };
const run = (study = {}, context = {}) =>
  audit({ ...s, ...study }, { ...c, ...context }).alerts;
assert.deepEqual(run(), []);
assert.deepEqual(run({ routes: [] }), []);
assert.equal(run({}, { hearing: [{ ...h, meeting: "لم يثبت" }] }).length, 0);
assert.equal(run({}, { hearing: [{ ...h, meeting: "نُفي" }] })[0].level, 0);
assert.equal(run({}, { hearing: [h, { ...h, heard: "نفي" }] })[0].level, 0);
assert.equal(
  run({}, { hearing: [{ ...h, student: 7, teacher: 6 }] })[0].level,
  2,
);
assert.equal(
  run({ routes: [{ ...r, excluded: true }] }, { hearing: [] }).length,
  0,
);
assert.equal(
  run({}, { profiles: { 6: { born: 101 }, 7: { died: 100 } } })[0].level,
  0,
);
assert.equal(
  run({}, { profiles: { 6: { born: 100 }, 7: { died: 100 } } }).length,
  0,
);
const i = {
  route_link_id: 11,
  route_id: 10,
  status: "مقبول",
  candidate_id: 91,
};
assert.equal(
  run({ identifications: [i, { ...i, candidate_id: 92 }] })[0].level,
  0,
);
assert.deepEqual(
  run({ identifications: [i, { ...i, candidate_id: 92, route_link_id: 12 }] }),
  [],
);
const j = {
  target: "مخرج",
  subject: 108,
  author: "س",
  id: 90,
  preference: "صحيح موقوفًا",
  reason: "معلل",
  body: "حكم",
};
const e = { key: "clue:1", label: "حفظ · الرفع", source: "كتاب", body: "نص" };
assert.equal(run({ judgments: [j], evidence: [e] })[0].area, "الأدلة المخالفة");
assert.deepEqual(
  run({ judgments: [j], evidence: [{ ...e, cluster: 901 }] }),
  [],
);
assert.deepEqual(
  run({ judgments: [{ ...j, preference: "لا يصح موقوفًا" }], evidence: [e] }),
  [],
);
const past = { ...j, id: 89, preference: "مرفوع" };
assert.deepEqual(run({ judgments: [j, past] }), []);
assert.equal(run({ judgments: [j, { ...past, author: "ص" }] })[0].level, 1);
const g = { ...j, target: "طريق", subject: 10, body: "إسناده حسن" };
assert.equal(
  run({ judgments: [g, { ...g, author: "ص", body: "إسناده ضعيف" }] })[0].level,
  1,
);
const point = (value) => [
  {
    place: "متن",
    title: "لفظ",
    readings: [{ presence: "أثبته", value, route: "r10" }],
  },
];
assert.deepEqual(run({ points: point("وَرَدَ هذا اللفظ") }), []);
assert.equal(run({ points: point("لم يرد هنا") })[0].level, 3);
assert.equal(
  run({ points: point("لم يرد هنا"), routes: [{ ...r, matns: [] }] })[0].area,
  "الطرق",
);
assert.equal(
  run({
    sharedCritics: [{ target_id: 6, text_verbatim: "نص", scope_teacher_id: 9 }],
  }).length,
  0,
);
console.log(
  "Audit scopes, hearing, chronology, identification, grades, wording and counterevidence passed",
);
