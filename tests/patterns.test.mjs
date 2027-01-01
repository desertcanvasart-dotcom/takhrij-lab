import assert from "node:assert/strict";
import { routeEvents, detect, filterPatterns } from "../lib/patterns.ts";
const route = (id, hadith, cluster, status = "مرفوع", ids = [1, 2, 3]) => ({
  id,
  hadith,
  cluster,
  status,
  kind: "مسندة",
  code: "r" + id,
  chain: ids.map((id, i) => ({ id, position: i + 1, name: "راو " + id })),
  texts: [{ id, text: "نَهَى عن استعمال ماء الإناء مرتين", source: "مصدر" }],
});
const a = route(1, 11, 3),
  b = route(2, 11, 3, "موقوف"),
  c = route(3, 12, 4, "موقوف");
const patterns = (...rs) => detect(routeEvents(rs).events);
const select = (rows, family) => rows.filter((p) => p.family === family);
const local = patterns(a, b);
assert.equal(select(local, "divergence").length, 2);
assert.equal(select(local, "link")[0].chains, 1);
assert.equal(select(patterns(a, c), "divergence").length, 0);
assert.equal(select(patterns(a, { ...b, cluster: 7 }), "divergence").length, 0);
assert.equal(
  select(patterns(a, route(4, 13, 9, "مرفوع", [3, 2, 1])), "link").length,
  0,
);
assert.equal(
  select(patterns(a, { ...b, texts: a.texts }), "wording").length,
  0,
);
assert.equal(
  select(
    patterns(a, { ...b, texts: [{ ...b.texts[0], omitted: "مختصر" }] }),
    "wording",
  ).length,
  0,
);
assert.equal(select(patterns(a, b), "wording").length > 0, true);
assert.equal(patterns(a, { ...b, usable: "لا يُستشهد به" }).length, 0);
assert.equal(patterns(a, a).length, 0);
assert.equal(
  select(patterns(a, route(7, 12, 4, "موقوف", [1, 2, 1])), "link").length,
  0,
);
const cross = patterns(a, b, c);
assert.equal(filterPatterns(cross, "segment", "cross", 3, "r3", 12).length, 1);
assert.equal(filterPatterns(cross, "link", "cross", 2, "", 99).length, 0);
assert.equal(filterPatterns(local, "", "cross", 2, "", 0).length, 0);
assert.equal(filterPatterns(cross, "divergence", "local", 2, "", 11).length, 2);
console.log(
  "Pattern scope, chain order, divergence, witness deduplication and filters passed",
);
const report = { ...b, kind: "حكاية بلا سند" };
assert.equal(select(patterns(a, report), "link").length, 0);
assert.equal(routeEvents([report]).skipped.length, 1);
