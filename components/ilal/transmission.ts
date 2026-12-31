import type { Person, Route } from "./engine";
import type { Context, Entry, Profile } from "./research";

// Rounded modern coordinates from GeoNames via cities.json (CC BY 4.0).
// A nisba is only a name-based hint and never supplies a hearing location.
export const cities: [string, number, number, string][] = [
  ["مكة", 21.43, 39.83, "المكي مكة المكرمة"],
  ["المدينة", 24.47, 39.61, "المدني المدينة المنورة"],
  ["جدة", 21.49, 39.19, ""],
  ["الطائف", 21.27, 40.42, "الطائفي"],
  ["تبوك", 28.4, 36.57, "التبوكي"],
  ["الكوفة", 32.05, 44.44, "الكوفي"],
  ["البصرة", 30.51, 47.78, "البصري"],
  ["بغداد", 33.34, 44.4, "البغدادي"],
  ["الموصل", 36.34, 43.12, "الموصلي"],
  ["سامراء", 34.2, 43.89, "السامرائي"],
  ["دمشق", 33.51, 36.29, "الدمشقي"],
  ["حمص", 34.72, 36.73, "الحمصي"],
  ["حماة", 35.13, 36.76, "الحموي"],
  ["حلب", 36.2, 37.16, "الحلبي"],
  ["الرقة", 35.95, 39.01, "الرقي"],
  ["حران", 36.86, 39.03, "الحراني"],
  ["أنطاكية", 36.21, 36.16, "الأنطاكي"],
  ["طرسوس", 36.92, 34.89, "الطرسوسي"],
  ["بيروت", 33.89, 35.5, "البيروتي"],
  ["القدس", 31.77, 35.22, "المقدسي بيت المقدس"],
  ["الرملة", 31.93, 34.86, "الرملي"],
  ["غزة", 31.5, 34.47, "الغزي"],
  ["القاهرة", 30.06, 31.25, "القاهري"],
  ["الإسكندرية", 31.2, 29.92, "الإسكندراني"],
  ["أسوان", 24.09, 32.9, "الأسواني"],
  ["القيروان", 35.68, 10.1, "القيرواني"],
  ["تونس", 36.82, 10.17, "التونسي"],
  ["قرطبة", 37.89, -4.77, "القرطبي"],
  ["صنعاء", 15.35, 44.21, "الصنعاني"],
  ["عدن", 12.78, 45.04, "العدني"],
  ["زبيد", 14.2, 43.32, ""],
  ["مسقط", 23.58, 58.41, "المسقطي"],
  ["الري", 35.59, 51.44, "الرازي"],
  ["همذان", 34.8, 48.51, "الهمذاني"],
  ["الأهواز", 31.32, 48.68, "الأهوازي"],
  ["أصبهان", 32.65, 51.67, "الأصبهاني الأصفهاني أصفهان"],
  ["شيراز", 29.61, 52.53, "الشيرازي"],
  ["قزوين", 36.27, 50, "القزويني"],
  ["قم", 34.64, 50.88, "القمي"],
  ["نيسابور", 36.21, 58.8, "النيسابوري"],
  ["هراة", 34.35, 62.2, "الهروي"],
  ["بلخ", 36.76, 66.9, "البلخي"],
  ["بخارى", 39.77, 64.43, "البخاري"],
  ["سمرقند", 39.65, 66.96, "السمرقندي"],
  ["كابل", 34.53, 69.17, "الكابلي"],
];
const tidy = (s: string) =>
  s
    .normalize("NFC")
    .replace(/[\u0640\u064b-\u0652\u0670]/g, "")
    .replace(/[آإأٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim();
const byName = new Map<string, (typeof cities)[number]>();
const byNisba = new Map<string, (typeof cities)[number]>();
for (const city of cities) {
  byName.set(tidy(city[0]), city);
  for (const alias of [
    "مكة المكرمة",
    "المدينة المنورة",
    "بيت المقدس",
    "أصفهان",
  ])
    if (city[3].includes(alias)) byName.set(tidy(alias), city);
  for (const term of city[3].split(" "))
    if (term.endsWith("ي")) byNisba.set(tidy(term), city);
}
export function cityFor(text: string, nisba = false) {
  return (nisba ? byNisba : byName).get(tidy(text));
}
export function lifespan(person: Person, p?: Profile) {
  const start = p?.born ?? p?.latestBirth ?? null;
  const end = p?.died ?? p?.earliestDeath ?? person.death ?? null;
  const estimated =
    p?.died == null && p?.earliestDeath == null && person.death != null;
  const range = (x?: number | null, y?: number | null) =>
    x != null && y != null && x !== y ? x + "–" + y : String(x ?? y ?? "");
  const label = [
    start != null && "مولد " + range(p?.born, p?.latestBirth),
    end != null &&
      (estimated
        ? "وفاة تقديرية " + end
        : "وفاة " + range(p?.earliestDeath, p?.died)),
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    start,
    end,
    estimated,
    label: label ? label + " هـ" : "لا تاريخ مسجّل",
    source: [p?.source, estimated && "تقدير آلي من تقريب التهذيب"]
      .filter(Boolean)
      .join(" · "),
  };
}
export type Site = {
  place: string;
  kind: string;
  period: string;
  source: string;
  hint: boolean;
  personal: boolean;
};
export function transmission(
  route: Route,
  context: Context,
  notes: Entry[],
  showHints: boolean,
) {
  const chain = [...route.chain].reverse();
  return chain.map((person, i) => {
    const profile = context.profiles[person.id],
      teacher = chain[i - 1];
    const records = teacher
      ? context.hearing.filter(
          (r) => r.student === person.id && r.teacher === teacher.id,
        )
      : [];
    const places: Site[] = [];
    function add(
      place: string,
      kind: string,
      period: string,
      source: string,
      hint = false,
      personal = false,
    ) {
      if (!place || (!showHints && hint)) return;
      places.push({
        place,
        kind,
        period: period || "",
        source: source || "",
        hint,
        personal,
      });
    }
    for (const s of profile?.places ?? [])
      add(s.place, s.kind || "موضع", s.period, s.source, s.kind === "نسبة");
    for (const e of notes)
      if (e.site?.person === person.id)
        add(e.site.place, e.site.kind, e.site.period, e.source, false, true);
    for (const r of records)
      if (r.place)
        add(
          r.place,
          r.disputed ? "سماع مختلف فيه" : "موضع السماع",
          r.year ?? "",
          r.source ?? "",
        );
    for (const nisba of new Set([
      ...(person.nisbas ?? []),
      person.nisba ?? "",
      ...person.name.split(/\s+/),
    ])) {
      const city = nisba && cityFor(nisba, true);
      if (city && !places.some((s) => s.hint && s.place === city[0]))
        add(city[0], "نسبة محتملة", "", "قراءة آلية للنسبة · " + nisba, true);
    }
    const events = records
      .filter((r) => r.place)
      .map((r) => (r.disputed || !r.source ? undefined : cityFor(r.place!)));
    const location = events.length === 1 ? events[0] : undefined;
    return {
      person,
      teacher,
      records,
      places,
      location,
      life: lifespan(person, profile),
    };
  });
}
export function plot(steps: ReturnType<typeof transmission>) {
  const points = new Map<
    string,
    { city: (typeof cities)[number]; indices: Set<number>; hint: boolean }
  >();
  steps.forEach((step, i) =>
    step.places.forEach((site) => {
      const city = cityFor(site.place);
      if (!city) return;
      const row = points.get(city[0]) ?? {
        city,
        indices: new Set<number>(),
        hint: true,
      };
      row.hint = row.hint && site.hint;
      row.indices.add(i);
      points.set(city[0], row);
    }),
  );
  return [...points.values()];
}
