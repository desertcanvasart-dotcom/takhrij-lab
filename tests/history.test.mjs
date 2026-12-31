import assert from "node:assert/strict";
import {
  revise,
  versionId,
  threadOf,
  currentDecisions,
  mergeNotes,
  readBook,
} from "../components/ilal/research.ts";

const key = "takhrij:madar:12";
const roundtrip = (entries) => readBook(JSON.stringify({ entries, key }), key);
const old = {
  title: "مراجعة",
  body: "الأصل",
  source: "الإحالة",
  review: { issue: "v3-0011223344556677", state: "reviewed" },
};
const t = threadOf(old);
const a = revise(
  [old],
  { ...old, review: { ...old.review, state: "deferred" } },
  t,
  "مؤجلة",
  "مراجعة الأصل",
);
const b = revise([old], { ...old, body: "مراجعة ثانية" }, t, "مراجعة", "قرينة");
const merged = mergeNotes([old], [old, a], [old, b]);
assert.equal(merged.length, 3);
assert.deepEqual(currentDecisions(merged), [b, a]);
const restored = revise(merged, old, t, "مراجعة", "رجوع", versionId(old));
const history = [...merged, restored];
assert.deepEqual(roundtrip(history), history);
assert.deepEqual(currentDecisions(roundtrip(history.toReversed())), [restored]);
assert.deepEqual(mergeNotes(history, [old], history), history);
assert.throws(() => roundtrip([...history, a]));
assert.throws(() => roundtrip([a]));
assert.throws(() =>
  roundtrip([old, { ...a, revision: { ...a.revision, at: "bad" } }]),
);
assert.throws(() =>
  roundtrip([
    old,
    { ...a, revision: { ...a.revision, parents: [versionId(b)] } },
    { ...b, revision: { ...b.revision, parents: [versionId(a)] } },
  ]),
);
assert.throws(() =>
  readBook(JSON.stringify({ entries: history, key }), key + "1"),
);
const note = { title: "حكم", body: "نص", source: "كتاب" };
const personal = revise(
  [],
  note,
  "personal:" + crypto.randomUUID(),
  "قرار",
  "سبب",
);
const other = revise([], note, "record:42", "قرار", "سبب");
assert.throws(() =>
  roundtrip([
    personal,
    {
      ...other,
      revision: { ...other.revision, parents: [versionId(personal)] },
    },
  ]),
);
assert.deepEqual(currentDecisions(roundtrip([personal, other, note])), [
  personal,
  other,
  note,
]);
console.log(
  "History: legacy, conflict, resolution, restore, backup and isolation passed",
);
