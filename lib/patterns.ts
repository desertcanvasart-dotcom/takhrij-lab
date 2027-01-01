import type { Path } from "./corroboration";
export const families = {
  divergence: "اختلاف الرفع والوقف",
  link: "التلميذ والشيخ",
  segment: "تتابع ثلاثة رواة",
  narrator: "الرواة المشتركون",
  wording: "الألفاظ المتكررة",
  critic: "مسائل النقاد",
  clue: "قرائن الترجيح",
  judgment: "الأحكام المسجّلة",
  decision: "قرارات دفتري",
};
export type Family = keyof typeof families;
export type RecordRef = {
  id: string;
  hadith: number;
  cluster: number | null;
  title: string;
  body: string;
  source: string;
  href: string;
  status?: string;
  chain?: string;
};
export type Occurrence = {
  family: Family;
  key: string;
  label: string;
  ref: RecordRef;
};
export type Pattern = {
  family: Family;
  key: string;
  label: string;
  refs: RecordRef[];
  hadiths: number[];
  clusters: number[];
  chains: number;
  count: number;
};

export type Cluster = { id: number; hadith: number; label: string };
export const join = (...values: unknown[]) =>
  values.filter(Boolean).join(" · ");
export const normalize = (v: string) =>
  v
    .toLowerCase()
    .normalize("NFC")
    .replace(/[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const noise = new Set(
  "ﷺ عن ان قال رسول الله صلى صلي عليه وسلم النبي رضي عنه عنها حدثنا اخبرنا من في ما هو هي هذا كان الي على او ثم لا لم".split(
    " ",
  ),
);
const distinct = <T>(xs: T[]) => [...new Set(xs)];
function valid(r: Path) {
  return (
    r.kind === "مسندة" &&
    r.chain.length > 1 &&
    r.chain.every((p, i) => p.id && p.position === i + 1) &&
    new Set(r.chain.map((p) => p.id)).size === r.chain.length
  );
}
export function routeEvents(paths: Path[]) {
  const events: Occurrence[] = [];
  const skipped: { id: number; label: string; href: string }[] = [];
  let excluded = 0,
    incomplete = 0;
  const texts = new Set<number>();
  for (const r of paths) {
    const href = r.cluster
      ? "/madar/" + r.cluster + "#" + encodeURIComponent(r.code)
      : "/hadith/" + r.hadith;
    const ok = valid(r);
    if (!ok || r.usable === "لا يُستشهد به")
      skipped.push({
        id: r.id,
        href,
        label: join(
          r.code,
          r.status,
          r.usable === "لا يُستشهد به"
            ? r.usable
            : r.kind === "مسندة"
              ? "سند غير مكتمل أو غير منتظم"
              : r.kind || "نوع غير محدد",
        ),
      });
    if (r.usable === "لا يُستشهد به") {
      excluded++;
      continue;
    }

    const ref: RecordRef = {
      id: "r" + r.id,
      hadith: r.hadith,
      cluster: r.cluster,
      title: join(r.code, r.status),
      status: r.status || "",
      body: r.chain.map((p) => p.name).join(" ← "),
      chain: ok ? r.chain.map((p) => p.id).join("/") : undefined,
      source: join("طريق " + r.id, ...distinct(r.texts.map((t) => t.source))),
      href,
    };
    if (ok) {
      for (let i = 0; i < r.chain.length; i++) {
        for (const n of [1, 2, 3]) {
          const part = r.chain.slice(i, i + n);
          if (part.length !== n) continue;
          events.push({
            family: n === 1 ? "narrator" : n === 2 ? "link" : "segment",
            key: part.map((p) => p.id).join("/"),
            label: part.map((p) => p.name).join(" عن "),
            ref,
          });
        }
      }
    } else incomplete++;
    for (const t of r.texts) {
      if (!t.id || !t.text?.trim() || t.variant || t.omitted) continue;
      texts.add(t.id);
      const words = normalize(t.text).split(" ");
      const seen = new Set<string>();
      const reading: RecordRef = {
        ...ref,
        id: "w" + t.id,
        title: join(r.code, "نص " + t.id),
        body: t.text,
        source: t.source || "نص " + t.id,
      };
      for (let i = 0; i <= words.length - 4; i++) {
        const phrase = words.slice(i, i + 4);
        if (phrase.filter((w) => !noise.has(w) && w.length > 1).length < 2)
          continue;
        const label = phrase.join(" ");
        if (seen.has(label)) continue;
        seen.add(label);
        events.push({ family: "wording", key: label, label, ref: reading });
      }
    }
  }
  return { events, skipped, excluded, incomplete, texts: texts.size };
}
// Distinguish route records from independent chains and never multiply a witness
// by the number of route-source links that refer to it.
export function detect(events: Occurrence[]): Pattern[] {
  const groups = new Map<string, Map<string, Occurrence>>();
  for (const ev of events) {
    const key = ev.family + ":" + ev.key;
    if (!groups.has(key)) groups.set(key, new Map());
    const bucket = groups.get(key)!;
    const id = ev.ref.hadith + "/" + ev.ref.id;
    if (!bucket.has(id)) bucket.set(id, ev);
  }
  const out: Pattern[] = [];
  function append(
    family: Family,
    key: string,
    label: string,
    refs: RecordRef[],
  ) {
    const count = new Set(refs.map((r) => r.id)).size;
    if (count < 2) return;
    out.push({
      family,
      key: family + ":" + key,
      label,
      refs,
      hadiths: distinct(refs.map((r) => r.hadith)),
      clusters: distinct(refs.flatMap((r) => (r.cluster ? [r.cluster] : []))),
      chains: new Set(refs.flatMap((r) => (r.chain ? [r.chain] : []))).size,
      count,
    });
  }
  for (const bucket of groups.values()) {
    if (bucket.size < 2) continue;
    const values = [...bucket.values()];
    const { family, key, label } = values[0];
    const refs = values.map((e) => e.ref);
    append(family, key, label, refs);
    if (family === "link") {
      // A raised report in one study and a stopped report in another do not form a disagreement.
      const sides = new Map<string, Set<string>>();
      const scope = (r: RecordRef) => r.hadith + "/" + r.cluster;
      for (const ref of refs)
        if (ref.cluster && ref.status) {
          const k = scope(ref);
          if (!sides.has(k)) sides.set(k, new Set());
          sides.get(k)!.add(ref.status);
        }
      const matches = refs.filter(
        (r) =>
          ["مرفوع", "موقوف"].includes(r.status || "") &&
          sides.get(scope(r))?.has("مرفوع") &&
          sides.get(scope(r))?.has("موقوف"),
      );
      append("divergence", key, label, matches);
    }
  }
  return out.sort(
    (a, b) =>
      b.hadiths.length - a.hadiths.length ||
      b.clusters.length - a.clusters.length ||
      b.count - a.count ||
      a.key.localeCompare(b.key, "en"),
  );
}
export function filterPatterns(
  rows: Pattern[],
  family: string,
  scope: string,
  minimum: number,
  query: string,
  focus: number,
) {
  const terms = normalize(query).split(" ").filter(Boolean);
  return rows.filter(
    (p) =>
      (!family || p.family === family) &&
      (!focus || p.hadiths.includes(focus)) &&
      p.count >= minimum &&
      (scope === "all" ||
        (scope === "cross" && p.hadiths.length > 1) ||
        (scope === "local" && p.hadiths.length === 1) ||
        (scope === "clusters" && p.clusters.length > 1)) &&
      (!terms.length ||
        terms.every((t) => normalize(p.label).includes(t)) ||
        p.refs.some((r) => {
          const text = normalize(join(p.label, r.title, r.body, r.source));
          return terms.every((t) => text.includes(t));
        })),
  );
}
