import assert from "node:assert/strict";
import { discover, readings } from "../lib/corroboration.ts";
const text = "كلمة أولى ثانية ثالثة رابعة";
const route = (id, chain, overrides = {}) => ({
  id,
  code: "r" + id,
  cluster: 11,
  hadith: id,
  title: "دراسة",
  companion: chain.at(-1),
  status: "مرفوع",
  kind: "مسندة",
  chain: chain.map((id, i) => ({
    id,
    name: "اسم " + id,
    position: i + 1,
    companion: i === chain.length - 1,
  })),
  texts: [{ id, text, source: "أصل", location: id }],
  ...overrides,
});
const base = route(1, [1, 2, 3, 4]);
const check = (r, p = 0) =>
  discover(base, p, base.texts[0], [r]).hits[0]?.group;
const full = route(2, [5, 2, 3, 4]);
const partial = route(3, [6, 3, 4]);
assert.equal(check(base), undefined);
assert.equal(check(full), "full");
assert.equal(check(full, 1), "shared");
assert.equal(check(partial), "partial");
assert.equal(check(partial, 1), "full");
assert.equal(check(route(4, [7, 8, 9])), "witness");
assert.equal(check(route(4, [7, 8, 9], { naming: "رجل من أصحابه" })), "review");
assert.equal(check(route(4, [7, 3, 9])), "review");
assert.equal(check(route(5, [1, 2, 3, 4])), "duplicate");
assert.equal(check(route(6, [2, 3, 4])), "shared");
assert.equal(check({ ...full, usable: "لا يُستشهد به" }), undefined);
assert.equal(check({ ...full, status: "موقوف" }), "review");
assert.equal(check({ ...full, companion: 55 }), "review");
assert.equal(check({ ...full, kind: "حكاية بلا سند" }), "review");
assert.equal(check({ ...full, chain: [] }), "review");
assert.equal(check({ ...full, texts: [], wording: text }), "review");
for (const mod of [
  { location: 1 },
  { text: "لا " + text },
  { variant: true },
  { omitted: "مختصر" },
]) {
  assert.equal(
    check({ ...full, texts: [{ ...full.texts[0], ...mod }] }),
    "review",
  );
}
const unrelated = {
  ...full.texts[0],
  id: 77,
  text: "قال رسول الله عليه الصلاة والسلام",
};
assert.equal(check({ ...full, texts: [unrelated] }), undefined);
assert.equal(
  readings({ ...full, texts: [unrelated], wording: text }).length,
  1,
);
const result = discover(base, 0, base.texts[0], [
  base,
  { ...full, texts: [unrelated, full.texts[0]] },
  { ...partial, texts: [] },
]);
assert.equal(result.hits.length, 1);
assert.equal(result.hits[0].reading.id, 2);
assert.equal(result.missing, 1);
assert.throws(() => discover(base, 3, base.texts[0], [full]));
console.log(
  "Follow-up levels, cross-Hadith witness, scope, deduplication and ambiguity gates passed",
);
