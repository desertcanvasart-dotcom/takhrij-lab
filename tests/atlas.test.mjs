import assert from "node:assert/strict";
import {
  cityFor,
  lifespan,
  plot,
  transmission,
} from "../components/ilal/transmission.ts";
import { readBook, researchData } from "../components/ilal/research.ts";
import { adapt } from "../components/ilal/engine.ts";
const route = {
  id: 90,
  chain: [
    { id: 20, name: "طالب", nisbas: ["البصري"] },
    { id: 17, name: "شيخ" },
    { id: 14, name: "راو" },
  ],
};
const profile = {
  id: 17,
  birth_from: 85,
  birth_to: 89,
  death_from: 155,
  death_to: 159,
  places: [
    { kind: "رحلة", place: "مدينة مجهولة", period: "123", source: "أصل" },
  ],
};
const pairs = [
  {
    student_id: 20,
    teacher_id: 17,
    meeting: "أمكن",
    contemporary: "ثبت",
    hearing: "مختلف فيه",
    source: "كتاب",
  },
  { student_id: 17, teacher_id: 20, hearing: "ثبت" },
];
const facts = [
  {
    student_id: 17,
    narrator_id: 14,
    heard_place: "مكة",
    heard_year: "108",
    source: "سجل",
  },
  {
    student_id: 20,
    narrator_id: 17,
    heard_place: "البصرة",
    source: "سجل",
    disputed: "خلاف",
  },
];
const context = researchData([profile], [], pairs, facts);
const steps = transmission(route, context, [], true);
assert.deepEqual(
  steps.map((s) => s.person.id),
  [14, 17, 20],
);
assert.equal(steps[2].teacher.id, 17);
assert.equal(steps[2].records.length, 2);
assert.equal(steps[2].records[0].meeting, "أمكن");
assert.equal(steps[2].records[0].heard, "مختلف فيه");
assert.equal(steps[2].location, undefined);
assert.equal(steps[1].location[0], "مكة");
assert.equal(steps[1].life.label, "مولد 85–89 · وفاة 155–159 هـ");
assert.equal(steps[0].life.start, null);
assert.equal(steps[0].life.end, null);
assert.equal(plot(steps).length, 2);
assert.equal(cityFor("المصري", true), undefined);
assert.equal(cityFor("الكُوفَة")[0], "الكوفة");
assert.equal(cityFor("بلد مجهول"), undefined);
assert.equal(lifespan({ death: 147 }).estimated, true);
const blank = researchData([], [], [], []);
assert.equal(plot(transmission(route, blank, [], false)).length, 0);
assert.equal(plot(transmission(route, blank, [], true))[0].hint, true);
assert.equal(transmission(route, blank, [], true)[2].location, undefined);
assert.equal(transmission({ chain: [] }, blank, [], true).length, 0);
const note = {
  title: "موضع",
  body: "رحلة",
  source: "مصدر",
  site: { person: 14, place: "دمشق", period: "100", kind: "رحلة" },
};
const restore = (e) =>
  readBook(JSON.stringify({ key: "atlas", entries: [e] }), "atlas");
assert.deepEqual(restore(note), [note]);
assert.throws(() => restore({ ...note, source: "" }));
assert.throws(() => restore({ ...note, site: { ...note.site, person: null } }));
const custom = transmission(route, blank, [note], false);
assert.equal(custom[0].places[0].personal, true);
assert.equal(custom[1].places.length, 0);
assert.equal(custom[0].location, undefined);
assert.equal(plot(custom)[0].city[0], "دمشق");
const r = adapt({
  cluster: { id: 100 },
  routes: [{ id: 90 }],
  links: [],
  sources: [
    { route_id: 90, author_death: 302, work: "أصل" },
    { route_id: 90, author_death: 310, superseded: true },
  ],
  critics: [],
  qarain: [],
  variants: [],
}).routes[0];
assert.deepEqual(r.works, [{ source: "أصل", death: 302 }]);
console.log(
  "Atlas scope, chronology, location provenance, disputed hearing and note validation passed",
);
