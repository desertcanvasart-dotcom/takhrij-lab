import assert from "node:assert/strict";
import {
  usage,
  identity,
  profile,
  contains,
  comparisonKey,
  directory,
  related,
  cite,
} from "../lib/criticMethods.ts";
const a = {
  id: 12,
  critic: "ناقد",
  critic_id: null,
  body: "ثِقَةٌ، ثقة",
  kind: "راو",
  subject: 20,
  teacher: null,
  basis: null,
  verdict: null,
  via: "نقل",
  location: 77,
};
const b = { ...a, id: 14, body: "ثقة ثقة", location: 81 };
assert.equal(contains(a.body, "ثقة"), true);
assert.equal(contains("ثقتان", "ثقة"), false);
assert.equal(contains("لَيْسَ بِصَحِيحٍ", "ليس بصحيح"), true);
assert.equal(contains("ليس بصحيح", "صحيح"), false);
const p = profile([
  a,
  b,
  { ...b, researcher: true },
  { ...b, critic: "غير محدد" },
]);
assert.equal(p.count, 2);
assert.equal(p.subjects, 1);
assert.equal(p.terms.find((t) => t.word === "ثقة").count, 2);
assert.equal(p.comparisons[0].same, true);
assert.equal(profile([a, { ...b, body: "صدوق" }]).comparisons[0].same, false);
for (const change of [
  { teacher: 25 },
  { basis: 18 },
  { verdict: "على الراوي" },
  { kind: "طريق" },
  { subject: 40 },
  { subject: null },
])
  assert.equal(profile([a, { ...b, ...change }]).comparisons.length, 0);
assert.equal(comparisonKey({ ...a, researcher: true }), null);
assert.equal(identity({ ...a, critic: "قال المؤلف عن الروايات" }), "unknown");
assert.equal(
  directory([
    a,
    { ...a, critic_id: 1 },
    { ...a, critic_id: 2 },
    { ...a, critic_id: 1, critic: "اسم آخر" },
  ]).length,
  3,
);
assert.notEqual(
  identity({ ...a, critic: "ناقد أ" }),
  identity({ ...a, critic: "ناقد ا" }),
);
const study = {
  id: 9,
  hadith: 8,
  routes: [
    { id: 60, cluster: 11, chain: [{ id: 20 }, { id: 25 }, { id: 30 }] },
  ],
  evidence: [],
};
assert(related({ ...a, teacher: 25 }, study));
assert(!related({ ...a, teacher: 30 }, study));
assert(!related({ ...a, kind: "طريق" }, study));
assert(related({ ...a, kind: "صلة", student: 20, mentor: 25 }, study));
assert(related({ ...a, kind: "مخرج", cluster: 11 }, study));
assert(!related({ ...a, kind: "حديث", hadith: 999 }, study));
assert.match(cite(a), /بواسطة نقل/);
assert.match(cite({ ...a, location: null, via: null }), /غير مسجّلة/);
console.log(
  "Critic identity, scope, attribution, phrase counting and comparison checks passed",
);

const usageSample = usage(
  [
    a,
    b,
    { ...a, id: 15, body: "ثقة إلا في حديثه عن فلان" },
    { ...a, id: 16, body: "صدوق ربما يهم" },
  ],
  "ثقة",
);
assert.equal(usageSample.count, 3);
assert.equal(usageSample.distinct, 2);
assert.deepEqual(
  usageSample.qualified.map((x) => x.id),
  [15],
);
