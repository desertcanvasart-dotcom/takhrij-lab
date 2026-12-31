import assert from "node:assert/strict";
import { catalog, snapshot, changes } from "../components/ilal/dependencies.ts";
import {
  readBook,
  revise,
  investigation,
} from "../components/ilal/research.ts";
const route = (id, person) => ({
  id,
  code: "r" + id,
  chain: [
    { id: person, name: "اسم" },
    { id: 900, name: "شيخ" },
  ],
  sources: ["ب", "أ"],
  matns: [{ id: 1, text: "نص" }],
  text: true,
  kind: "مرفوع",
  status: "تام",
  wording: "لفظ",
});
const study = {
  id: 111,
  routes: [route(10, 100), route(20, 200)],
  points: [],
  evidence: [],
  judgments: [{ id: 5, target: "طريق", subject: 10, body: "حكم" }],
};
const ctx = { profiles: {}, hearing: [] };
const snap = (s = study, c = ctx, entries = []) =>
  snapshot(catalog(s, c, entries), [10], "", []);
const old = snap();
function delta(change) {
  const s = structuredClone(study);
  change(s);
  return changes(old, snap(s));
}
assert.equal(
  delta((s) => {
    s.routes.reverse();
    s.routes[1].sources.reverse();
  }).length,
  0,
);
assert.equal(delta((s) => (s.routes[1].chain[0].name = "آخر")).length, 0);
assert.equal(delta((s) => s.routes[0].chain.reverse())[0].kind, "chain");
assert.equal(
  delta((s) => (s.routes[0].matns[0].text = "زيادة"))[0].priority,
  3,
);
assert.equal(delta((s) => s.routes.push(route(31, 101)))[0].kind, "other");
assert.equal(
  delta((s) =>
    s.evidence.push({ key: "critic:55", narrator: 200, label: "قول" }),
  ).length,
  0,
);
assert.equal(
  delta((s) =>
    s.evidence.push({ key: "critic:55", narrator: 100, label: "قول" }),
  )[0].direct,
  false,
);
assert.equal(
  changes(old, snap(study, { ...ctx, profiles: { 100: { died: 175 } } }))[0]
    .kind,
  "person",
);
assert.equal(
  changes(
    old,
    snap(study, {
      ...ctx,
      hearing: [{ student: 100, teacher: 900, text: "ثبت" }],
    }),
  )[0].kind,
  "pair",
);
assert.equal(
  changes(
    old,
    snap(study, ctx, [
      { opinion: { route: 10, critic: "نقد" }, source: "أ", body: "رأي" },
    ]),
  )[0].kind,
  "critic",
);
const x = structuredClone(study);
x.judgments = [];
assert.equal(changes(old, snap(x), "record:5")[0].direct, true);
const a = { title: "أ", body: "رأي", source: "إحالة" };
const e = revise([], a, "personal:" + crypto.randomUUID(), "قرار", "سبب");
e.revision.watch = old;
const read = () => readBook(JSON.stringify({ key: "k", entries: [e] }), "k");
assert.deepEqual(read(), [e]);
const linked = (entries) => snapshot([], [], e.revision.thread, entries);
assert.equal(
  changes(linked([e]), linked([{ ...e, body: "تعديل" }]))[0].direct,
  true,
);
e.revision.watch = { ...old, routes: [-1] };
assert.throws(read);
const finding = {
  kind: "other",
  title: "مسألة",
  groups: [{ label: "وجه", routes: study.routes }],
};
const issue = investigation(study, [finding], []).issues[0];
const review = { ...a, review: { issue: issue.id, state: "reviewed" } };
assert.equal(investigation(study, [finding], [review]).done, 1);
assert.equal(
  investigation(study, [finding], [review], undefined, [review]).done,
  0,
);
console.log(
  "Impact scope, addition, withdrawal, priority, review reopening and notebook validation passed",
);
const pinned = snapshot(
  catalog(study, ctx, []),
  [10],
  "",
  [],
  "saved",
  "person:200",
);
const newBio = snapshot(
  catalog(study, { ...ctx, profiles: { 200: { died: 200 } } }, []),
  [10],
  "",
  [],
  "saved",
  "person:200",
);
assert.equal(changes(pinned, newBio)[0].direct, true);
e.revision.watch = pinned;
assert.deepEqual(read(), [e]);
const shared = delta(
  (s) =>
    (s.sharedCritics = [
      { id: 5, target_id: 100, scope_teacher_id: 900, critic: "ناقد" },
    ]),
);
assert.equal(shared[0].kind, "critic");
assert.equal(
  delta(
    (s) =>
      (s.sharedCritics = [{ id: 5, target_id: 100, scope_teacher_id: 901 }]),
  ).length,
  0,
);
