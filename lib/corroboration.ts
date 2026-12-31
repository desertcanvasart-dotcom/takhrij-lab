// Chains run from the collector's side toward the Companion.
export type Person = {
  id: number | null;
  name: string;
  position: number;
  companion: boolean;
};
export type Reading = {
  id: number | null;
  text: string;
  source: string;
  location: number | null;
  variant?: boolean;
  omitted?: string | null;
};
export type Path = {
  id: number;
  code: string;
  cluster: number | null;
  hadith: number;
  title: string;
  companion: number | null;
  naming: string | null;
  status: string | null;
  kind: string | null;
  usable: string | null;
  wording: string | null;
  chain: Person[];
  texts: Reading[];
};
export const labels = {
  full: "متابعة تامة محتملة",
  partial: "متابعة قاصرة محتملة",
  witness: "شاهد محتمل",
  review: "بحاجة إلى تحرير",
  shared: "مسار مشترك",
  duplicate: "إسناد مكرر",
};
export type Group = keyof typeof labels;
export type Match = {
  path: Omit<Path, "texts" | "wording">;
  reading: Reading;
  group: Group;
  reason: string;
  warnings: string[];
  common: string[];
  join: number;
  score: number;
};
const normalize = (s: string) =>
  s
    .replace(
      /[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u200b-\u200f]/g,
      "",
    )
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^ء-ي0-9٠-٩]+/g, " ")
    .trim();
const stop = new Set(
  "صلي الله عليه وسلم رسول النبي عن ان قال حدثنا اخبرنا سمعت رضي عنه عنها في من ما هو هي علي الي هذا هذه اذا ثم كان قد او وقد".split(
    " ",
  ),
);
const negative = /^(?:و|ف)?(?:لا|لم|لن|ليس|ليست|ما|غير|الا)$/;
function tokens(s: string) {
  const all = normalize(s).split(" ");
  return {
    all,
    terms: [
      ...new Set(
        all.filter((t) => t.length > 1 && !stop.has(t) && !negative.test(t)),
      ),
    ],
    neg: all.filter((t) => negative.test(t)).join(" "),
  };
}
export function readings(r: Path): Reading[] {
  const actual = r.texts.filter((t) => t.id != null && t.text?.trim());
  if (actual.length) return actual;
  return r.wording?.trim()
    ? [
        {
          id: null,
          text: r.wording,
          location: null,
          source:
            r.texts
              .map((x) => x.source)
              .filter(Boolean)
              .join("، ") || "بلا إحالة",
        },
      ]
    : [];
}
function valid(r: Path) {
  return (
    r.chain.length >= 2 &&
    r.chain.every((p, i) => p.position === i + 1 && p.id != null && p.id > 0) &&
    new Set(r.chain.map((p) => p.id)).size === r.chain.length
  );
}
function unclear(r: Path) {
  const last = r.chain.at(-1);
  return (
    !last?.companion ||
    !r.companion ||
    last.id !== r.companion ||
    !last.name ||
    /(^| )(رجل|امراه|احد|فلان|بعض|مبهم|مجهول|صحابي|شيخ)( |$)/.test(
      normalize(last.name + " " + (r.naming ?? "")),
    )
  );
}
export function discover(
  base: Path,
  pivot: number,
  reading: Reading,
  paths: Path[],
) {
  const left = tokens(reading.text);
  const hits: Match[] = [];
  let excluded = 0,
    missing = 0;
  if (
    !valid(base) ||
    base.chain[pivot]?.id == null ||
    pivot >= base.chain.length - 1 ||
    base.usable === "لا يُستشهد به"
  )
    throw Error("Invalid comparison base");
  for (const path of paths) {
    if (path.id === base.id) continue;
    if (path.usable === "لا يُستشهد به") {
      excluded++;
      continue;
    }
    const options = readings(path);
    if (!options.length) {
      missing++;
      continue;
    }
    let best: Match | undefined;
    for (const choice of options) {
      const right = tokens(choice.text);
      const common = left.terms.filter((t) => right.terms.includes(t));
      const exact = left.all.join(" ") === right.all.join(" ");
      const ratio =
        common.length /
        Math.max(1, Math.min(left.terms.length, right.terms.length));
      if (common.length < 2 || (!exact && (common.length < 3 || ratio < 0.5)))
        continue;
      const warnings: string[] = [];
      if (!valid(path)) warnings.push("سلسلة ناقصة أو غير منتظمة");
      if (unclear(base) || unclear(path))
        warnings.push("هوية الصحابي مبهمة أو لا تطابق نهاية السند");
      if (
        !base.status ||
        base.status !== path.status ||
        !["مرفوع", "موقوف"].includes(base.status)
      )
        warnings.push("اختلاف الرفع والوقف أو عدم ضبط النسبة");
      if (base.kind !== "مسندة" || path.kind !== "مسندة")
        warnings.push("طريق غير مسند أو غير محدد النوع");
      if (!reading.id || !choice.id)
        warnings.push("المقارنة تشمل ملخصًا دون نص منقول");
      if (reading.variant || choice.variant)
        warnings.push("يختلف سند الموضع عن السند العام، فراجع الأصل");
      if (reading.omitted || choice.omitted)
        warnings.push("ورد تنبيه على اختصار المتن");
      if (left.neg !== right.neg)
        warnings.push("اختلاف أداة نفي أو استثناء محتملة");
      if (reading.location && reading.location === choice.location)
        warnings.push("الموضع المصدري واحد");
      const a = base.chain,
        b = path.chain;
      let n = 0;
      while (
        n < Math.min(a.length, b.length) &&
        a[a.length - 1 - n].id === b[b.length - 1 - n].id
      )
        n++;
      const join = a.length - n;
      let group: Group = "review",
        reason = "يلزم فحص أصل الرواية قبل تصنيفها";
      if (valid(path)) {
        if (n === a.length && n === b.length) {
          group = "duplicate";
          reason = "تطابقت معرّفات السند كاملة، فلا يُعد طريقًا مستقلًا";
        } else if (n === Math.min(a.length, b.length) || (n && join <= pivot)) {
          group = "shared";
          reason = "لا يظهر راوٍ بديل عند موضع البحث أو فوقه";
        } else if (n === 0) {
          if (
            a
              .slice(0, -1)
              .some((p) => b.slice(0, -1).some((q) => p.id === q.id))
          )
            warnings.push(
              "راوٍ مشترك مع اختلاف الصحابي، راجع احتمال اختلاف الوجه",
            );
          if (base.status !== "مرفوع")
            warnings.push("اختلاف الصحابي في رواية غير مرفوعة");
          if (!warnings.length) {
            group = "witness";
            reason = "اختلف الصحابي مع تقارب الألفاظ، فتحقّق من اتحاد المعنى";
          }
        } else {
          const peer = b[b.length - n - 1];
          if (
            [peer, a[pivot], a[join]].some(
              (p) =>
                !p.name ||
                /^(رجل|شيخ|فلان|مبهم|مجهول)( |$)/.test(normalize(p.name)),
            )
          )
            warnings.push("إبهام عند موضع المتابعة");
          if (b.some((p) => p.id === a[pivot].id))
            warnings.push("الراوي محل البحث حاضر في الطريقين");
          if (!warnings.length) group = join === pivot + 1 ? "full" : "partial";
          reason =
            peer.name +
            " يروي عن " +
            a[join].name +
            (join === pivot + 1
              ? "، شيخ الراوي المحدد"
              : "، فوق شيخ الراوي المحدد");
        }
      }
      const score = exact
        ? 100
        : Math.round(
            (200 * common.length) / (left.terms.length + right.terms.length),
          );
      const { texts, wording, ...summary } = path;
      const hit = {
        path: summary,
        reading: choice,
        group,
        reason,
        warnings,
        common,
        join: n ? join : -1,
        score,
      };
      if (
        !best ||
        score > best.score ||
        (score === best.score && warnings.length < best.warnings.length)
      )
        best = hit;
    }
    if (best) hits.push(best);
  }
  return { hits, missing, excluded };
}
