import assert from "node:assert/strict";
import { order, compose, emptyDraft, readDraft } from "../lib/report.ts";
const sections = Object.fromEntries(order.map((k) => [k, []]));
const block = {
  label: "طريق",
  body: "النص",
  refs: ["مصدر", "مصدر ", "مرجع آخر", ""],
};
sections.routes = [block];
sections.critics = [{ ...block, refs: ["مرجع آخر"] }];
sections.index = [{ ...block, refs: [] }];
const data = { title: "حديث", sections };
const draft = emptyDraft();
const a = compose(data, draft, []);
assert.deepEqual(a.references, ["مصدر", "مرجع آخر"]);
assert.equal(a.sections[0].blocks[0].citations, "[1] [2]");
assert.equal(a.sections[1].blocks[0].citations, "[2]");
assert.equal(a.sections.length, 3);
draft.parts.routes = { hidden: true };
draft.parts.conclusion = { text: "استنتاج", source: " إحالة\nمرجع آخر" };
const b = compose(data, draft, []);
assert.deepEqual(
  b.sections.map((x) => x.id),
  ["critics", "conclusion"],
);
assert.deepEqual(b.references, ["مرجع آخر", "إحالة"]);
assert.equal(b.sections.at(-1).blocks[0].citations, "[2] [1]");
draft.parts.critics = { compact: true, text: "تعليق مستقل", title: "نقد" };
const c = compose(data, draft, [{ ...block, body: "خاص", refs: ["دفتر"] }]);
assert(!JSON.stringify(c).includes("النص"));
assert.equal(c.sections[0].title, "نقد");
assert.equal(c.sections[1].blocks[0].body, "خاص");
assert(!JSON.stringify(compose(data, draft, [])).includes("خاص"));
assert.deepEqual(readDraft(JSON.stringify({ id: 32, draft }), 32), draft);
assert.throws(() => readDraft(JSON.stringify({ id: 32, draft }), 33));
assert.throws(() =>
  readDraft(
    JSON.stringify({
      id: 32,
      draft: { ...draft, parts: { routes: { title: 1 } } },
    }),
    32,
  ),
);
console.log(
  "Report citation numbering, selection, draft isolation, private notes and omission passed",
);
