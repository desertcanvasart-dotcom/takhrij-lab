import assert from "node:assert/strict";
import { analyze, complete, suggestions, wording } from "../lib/solitary.ts";
function route(id, chain, options = {}) {
  return {
    id,
    cluster: id,
    hadith: 20,
    status: "مرفوع",
    kind: "مسندة",
    companion: chain.at(-1),
    chain: chain.map((n, i) => ({
      id: n,
      name: "الراوي " + n,
      position: i + 1,
      companion: i === chain.length - 1,
    })),
    texts: [{ id, location: id, text: "جاء بالخبر" }],
    ...options,
  };
}
const a = route(1, [10, 20, 30, 40]);
const b = route(2, [11, 20, 30, 40]);
const c = route(3, [12, 31, 40]);
const d = route(4, [13, 22, 41]);
const dup = route(5, [10, 20, 30, 40]);
const inspect = (...r) => analyze([a, ...r], 1);
assert.equal(inspect(dup).unique.size, 1);
assert.equal(inspect(dup).origin, false);
assert.deepEqual(
  inspect(b, dup).layers.map((l) => l.kind),
  ["origin", "origin", "multiple"],
);
assert.equal(inspect(b, dup).origin, true);
assert.deepEqual(
  inspect(c).layers.map((l) => l.kind),
  ["multiple", "relative", "relative"],
);
assert.equal(inspect(d).ends.size, 2);
assert.equal(inspect(d).origin, false);
assert.equal(inspect(b, { ...d, hadith: 21 }).paths.length, 2);
assert.equal(inspect(b, { ...d, status: "موقوف" }).skipped.length, 1);
assert.equal(inspect(b, { ...d, usable: "لا يُستشهد به" }).ends.size, 1);
assert.equal(inspect(b, { ...d, chain: [] }).origin, false);
assert.equal(inspect(b, { ...d, naming: "رجل من الأنصار" }).uncertain, true);
assert.equal(inspect({ ...b, companion: 77 }).layers[0].kind, "uncertain");
assert.equal(
  inspect(route(6, [14, 20, 35, 40])).layers.at(-1).kind,
  "conflict",
);
assert.equal(analyze([route(1, [10, 10, 40])], 1), null);
assert.equal(
  analyze([route(1, [10, 20, 40], { usable: "لا يُستشهد به" })], 1),
  null,
);
const x = route(7, [11, 20, 30, 40], {
  texts: [{ id: 7, location: 7, text: "جاء مسرعًا" }],
});
const test = (...r) =>
  wording(inspect(...r).layers.at(-1), a, a.texts[0], "بالخَبَر");
assert.equal(test(x).state, "candidate");
assert.equal(test(b).state, "shared");
assert.equal(test(dup).state, "insufficient");
assert.equal(
  test({ ...x, texts: [{ ...x.texts[0], omitted: "مختصر" }] }).state,
  "insufficient",
);
assert.equal(
  test({ ...x, texts: [{ ...x.texts[0], variant: true }] }).state,
  "insufficient",
);
assert.equal(
  test({ ...x, texts: [{ ...x.texts[0], location: 1 }] }).state,
  "insufficient",
);
assert.equal(test({ ...x, texts: [], wording: "جاء" }).state, "insufficient");
assert.equal(complete({ ...a, texts: [] }).length, 0);
assert.equal(wording(inspect(x).layers.at(-1), a, a.texts[0], "خبر"), null);
assert(suggestions(inspect(x).layers.at(-1), a, a.texts[0]).includes("بالخبر"));
console.log(
  "Root, relative, ambiguous, duplicated, scope and wording cases passed",
);
