import assert from "node:assert/strict";
import {
  simulate,
  targets,
  initial,
  assessment,
  connections,
} from "../components/ilal/simulation.ts";
const make = (id, people, status = "موقوف") => ({
  id,
  cluster: 12,
  code: "r" + id,
  chain: people.map((id) => ({ id, name: "راو " + id })),
  status,
  matns: [{ id: 5, text: "متن" }],
});
const s = {
  id: 12,
  hadith: 700,
  points: [
    {
      title: "قراءة",
      readings: [
        { route: "r1", value: "أ", presence: "أثبته" },
        { route: "r2", presence: "لم يذكره والنص كامل" },
      ],
    },
  ],
  routes: [
    make(1, [2, 3, 4]),
    make(2, [2, 3, 4]),
    make(3, [5, 3, 4]),
    make(4, [2, 3, 4], "مرفوع"),
    { ...make(5, [1, 2]), excluded: true },
  ],
  judgments: [{ target: "مخرج", subject: 12, preference: "صحيح موقوفًا" }],
  evidence: [
    { key: "clue:1", favors: "الوقف" },
    { key: "clue:2", favors: "الرفع" },
    { key: "clue:3", cluster: 98, favors: "الرفع" },
    { key: "critic:1", narrator: 5, teacher: 3 },
  ],
};
const c = { hearing: [], profiles: { 5: { born: 130 }, 3: { died: 110 } } };
const snapshot = JSON.stringify(s);
const t = targets(s)[0];
const run = (x = {}, ctx = c) => simulate(s, ctx, t, { ...initial, ...x });
const base = run();
assert.equal(base.active.length, 4);
assert.equal(base.signatures.size, 2);
assert.equal(base.shared, 1);
assert.equal(base.texts, 1);
assert.deepEqual(base.common, ["3/4"]);
assert.equal(base.pro.length, 1);
assert.equal(base.con.length, 1);
for (const r of base.support)
  assert.equal(base.without.get(r.id), run({ routes: [r.id] }).signatures.size);
assert.equal(run({ links: ["4/3"] }).removed.length, 0);
assert.equal(run({ links: ["3/4"] }).support.length, 0);
assert.equal(run({ links: ["2/3"], routes: [1] }).removed.length, 3);
assert.equal(run({ evidence: ["clue:1"] }).pro.length, 0);
assert.ok(
  assessment(base, run({ evidence: ["clue:1"] })).some((n) =>
    n.includes("قرينة"),
  ),
);
const replace = (route, person) =>
  run({ replacement: { route, index: 0, person } });
assert.equal(replace(3, 2).signatures.size, 1);
assert.ok(!replace(3, 2).evidence.some((e) => e.key === "critic:1"));
assert.ok(replace(1, 5).checks[0].includes("تعارض زمني"));
assert.equal(replace(1, 0).removed.length, 1);
assert.equal(replace(1, 3).assumption, "");
const timing = {
  timing: true,
  period: "بعد الاختلاط",
  source: "مرجع",
  student: 2,
  teacher: 3,
};
const timed = (h) => run({ late: true }, { ...c, hearing: h }).removed.length;
assert.equal(timed([timing]), 3);
assert.equal(timed([{ ...timing, disputed: "نعم" }]), 0);
assert.equal(timed([timing, { ...timing, period: "قبل وبعد" }]), 0);
assert.equal(timed([{ ...timing, source: "" }]), 0);
assert.equal(connections(s, c).get("2/3").codes.length, 3);
assert.deepEqual(targets(s).find((o) => o.key === "point/0/أ").other, [2]);
assert.deepEqual(targets({ ...s, routes: [] }), []);
assert.equal(JSON.stringify(s), snapshot);
console.log(
  "Simulation assumptions, direction, time, deduplication, scope and immutability passed",
);
