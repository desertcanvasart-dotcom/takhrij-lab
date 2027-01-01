import type { Study } from "../components/ilal/engine";
export type Statement = {
  id: number;
  critic: string;
  critic_id: number | null;
  canonical: string | null;
  body: string;
  via: string | null;
  kind: string;
  subject: number | null;
  teacher: number | null;
  teacher_name: string | null;
  basis: number | null;
  basis_name: string | null;
  explained: boolean | null;
  reason: string | null;
  researcher: boolean | null;
  verdict: string | null;
  label: string | null;
  cluster: number | null;
  hadith: number | null;
  hadith_title: string | null;
  student: number | null;
  mentor: number | null;
  location: number | null;
  work: string | null;
  author: string | null;
  cited_as: string | null;
  volume: string | null;
  page: string | null;
  hadith_no: string | null;
  edition: string | null;
};
export const plain = (s: string) =>
  s
    .normalize("NFC")
    .replace(
      /[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u200b-\u200f]/g,
      "",
    )
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function identity(s: Statement) {
  if (s.researcher) return "research";
  if (s.critic_id != null) return "id:" + s.critic_id;
  const name = s.critic.trim();
  if (
    !name ||
    /^(?:غير محدد|غير معروف|مجهول|لم يسم|قال المؤلف|المؤلف|بعض|قيل)(?: |$)/.test(
      plain(name),
    )
  )
    return "unknown";
  return "name:" + name;
}
export function attributed(s: Statement) {
  return !["research", "unknown"].includes(identity(s));
}
export function byline(s: Statement) {
  if (s.critic_id != null && !s.researcher)
    return (s.canonical || s.critic) + " · " + s.critic_id;
  return s.critic || "غير مسمّى";
}
export function subject(s: Statement) {
  return [s.kind, s.label, s.subject == null ? "غير معيّن" : "#" + s.subject]
    .filter(Boolean)
    .join(" · ");
}
export function scope(s: Statement) {
  return [
    s.teacher != null ? "عن " + (s.teacher_name || s.teacher) : "",
    s.basis != null ? "بسبب " + (s.basis_name || s.basis) : "",
    s.verdict,
  ]
    .filter(Boolean)
    .join(" · ");
}
export function cite(s: Statement) {
  return [
    "قول رقم " + s.id,
    s.author,
    s.work,
    s.cited_as,
    s.edition,
    s.volume ? "ج " + s.volume : "",
    s.page ? "ص " + s.page : "",
    s.hadith_no ? "رقم " + s.hadith_no : "",
    s.location ? "موضع " + s.location : "",
    s.via ? "بواسطة " + s.via : "",
    !s.location && !s.via ? "الإحالة غير مسجّلة" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function related(s: Statement, study: Study) {
  const data = study.routes;
  if (s.kind === "راو" || s.kind === "صلة") {
    const id = s.kind === "راو" ? s.subject : s.student;
    const other = s.kind === "راو" ? s.teacher : s.mentor;
    return (
      id != null &&
      data.some((r) =>
        r.chain.some(
          (p, i) =>
            p.id === id && (other == null || r.chain[i + 1]?.id === other),
        ),
      )
    );
  }
  if (s.kind === "طريق") return data.some((r) => r.id === s.subject);
  if (s.cluster != null)
    return s.cluster === study.id || data.some((r) => r.cluster === s.cluster);
  if (s.hadith != null) return study.hadith === s.hadith;
  return study.evidence.some((e) => e.key === "critic:" + s.id);
}
export function directory(rows: Statement[]) {
  const groups = new Map<
    string,
    { key: string; name: string; count: number }
  >();
  for (const row of rows) {
    const key = identity(row);
    const name =
      key === "research"
        ? "ملاحظات الباحث"
        : key === "unknown"
          ? "نسبة غير محرّرة"
          : byline(row);
    const group = groups.get(key) ?? { key, name, count: 0 };
    group.count++;
    groups.set(key, group);
  }
  return [...groups.values()].sort(
    (a, b) =>
      Number(["research", "unknown"].includes(a.key)) -
        Number(["research", "unknown"].includes(b.key)) || b.count - a.count,
  );
}
// Count literal occurrences per statement, never infer a polarity from an isolated word.
export const vocabulary = [
  "ثقة",
  "ثقة ثقة",
  "ثبت",
  "صدوق",
  "ليس به بأس",
  "لا بأس به",
  "ليس بالقوي",
  "ضعيف",
  "مجهول",
  "متروك",
  "منكر",
  "صحيح",
  "حسن",
  "غريب",
  "مرسل",
  "موقوف",
  "مرفوع",
  "وهم",
  "أخطأ",
  "تفرد",
  "لم يسمع",
  "لا يصح",
  "ليس بصحيح",
  "أصح",
  "محفوظ",
];
export function contains(text: string, phrase: string) {
  const word = plain(phrase);
  return !!word && (" " + plain(text) + " ").includes(" " + word + " ");
}
export function comparisonKey(s: Statement) {
  if (!attributed(s) || s.subject == null || !plain(s.body)) return null;
  return JSON.stringify([s.kind, s.subject, s.teacher, s.basis, s.verdict]);
}
export function profile(rows: Statement[]) {
  const eligible = rows.filter(attributed);
  const buckets = new Map<string, Statement[]>();
  for (const row of eligible) {
    const key = comparisonKey(row);
    if (key) {
      const group = buckets.get(key) ?? [];
      group.push(row);
      buckets.set(key, group);
    }
  }
  const comparisons = [...buckets.values()]
    .filter((g) => g.length > 1)
    .map((group) => ({
      group,
      same: new Set(group.map((x) => plain(x.body))).size === 1,
    }));
  const terms = vocabulary
    .map((word) => ({
      word,
      count: eligible.filter((s) => contains(s.body, word)).length,
    }))
    .filter((x) => x.count)
    .sort((a, b) => b.count - a.count);
  return {
    count: eligible.length,
    subjects: new Set(
      eligible
        .filter((s) => s.subject != null)
        .map((s) => JSON.stringify([s.kind, s.subject])),
    ).size,
    citations: eligible.filter((s) => s.location != null).length,
    via: eligible.filter((s) => s.via).length,
    reasons: eligible.filter((s) => s.reason?.trim()).length,
    scoped: eligible.filter((s) => s.teacher != null).length,
    kinds: [...new Set(eligible.map((s) => s.kind))].map((kind) => ({
      kind,
      count: eligible.filter((s) => s.kind === kind).length,
    })),
    terms,
    comparisons,
  };
}

// Linguistic markers are invitations to read the quotation, not parsed
// restrictions on a narrator or automatic classifications of a critic.
export const markers = [
  "إلا",
  "لكن",
  "غير أن",
  "في حديثه",
  "في روايته",
  "إذا روى",
  "إذا حدث",
  "ربما",
  "أحيانًا",
  "وإن كان",
];
export function usage(rows: Statement[], word: string) {
  const subset = rows.filter((x) => attributed(x) && contains(x.body, word));
  const qualified = subset.filter((x) =>
    markers.some((m) => contains(x.body, m)),
  );
  const distinct = new Set(
    subset.map((s) =>
      JSON.stringify([comparisonKey(s) ?? s.id, plain(s.body)]),
    ),
  ).size;
  return {
    count: subset.length,
    qualified,
    distinct,
    narrators: subset.filter((x) => x.kind === "راو").length,
  };
}

export type ContextLink = {
  statement_id: number;
  hadith_id: number;
  cluster_id: number | null;
};
export type Connection = {
  hadith: number;
  cluster: number | null;
  direct: boolean;
};
export function indexContexts(rows: Statement[], links: ContextLink[]) {
  const index = new Map<number, Connection[]>();
  const indirect = new Set<number>();
  for (const r of rows) {
    const shared = r.kind === "راو" || r.kind === "صلة";
    if (shared) indirect.add(r.id);
    index.set(
      r.id,
      !shared && r.hadith != null
        ? [{ hadith: r.hadith, cluster: r.cluster, direct: true }]
        : [],
    );
  }
  for (const l of links) {
    if (!indirect.has(l.statement_id)) continue;
    const items = index.get(l.statement_id)!;
    if (
      !items.some((c) => c.hadith === l.hadith_id && c.cluster === l.cluster_id)
    )
      items.push({ hadith: l.hadith_id, cluster: l.cluster_id, direct: false });
  }
  return index;
}
// Match wording only in the quoted text. A topic can include a negation, a
// question or someone else's words and therefore does not establish a position.
export const themes = [
  {
    title: "الترجيح بين الروايات",
    terms: [
      "أصح",
      "وأصح",
      "أولى",
      "وأولى",
      "المحفوظ",
      "محفوظ",
      "الصواب",
      "بالصواب",
      "أشبه",
      "أرجح",
    ],
  },
  {
    title: "التفرد والاختلاف",
    terms: [
      "تفرد",
      "تفرّد به",
      "انفرد",
      "اختلف",
      "واختلف",
      "خالف",
      "يخالف",
      "لم يروه",
      "لا نعرفه إلا",
      "غريب",
    ],
  },
  {
    title: "الوصل والسماع",
    terms: [
      "سمع",
      "يسمع",
      "سماعه",
      "مرسل",
      "أرسله",
      "وصله",
      "متصل",
      "منقطع",
      "يرسل",
    ],
  },
  {
    title: "الرفع والوقف",
    terms: ["مرفوع", "موقوف", "رفعه", "وقفه", "يرفعه", "مرفوعا", "موقوفا"],
  },
  {
    title: "الضبط والخطأ",
    terms: [
      "ثقة",
      "ثقات",
      "ثبت",
      "صدوق",
      "حافظ",
      "حفظه",
      "يخطئ",
      "أخطأ",
      "وهم",
      "اختلط",
      "تغير",
      "أوثق",
      "ضعيف",
    ],
  },
  {
    title: "ألفاظ الحكم على الرواية",
    terms: [
      "صحيح",
      "الصحيح",
      "حسن",
      "منكر",
      "باطل",
      "لا يصح",
      "ليس بصحيح",
      "يصح",
      "بالصحيح",
    ],
  },
  { title: "الاستثناء والتقييد", terms: markers },
];
export function methodGroups(rows: Statement[]) {
  const eligible = rows.filter(attributed);
  return themes
    .map(({ title, terms }) => {
      const hits = eligible.flatMap((row) => {
        const words = terms.filter((w) => contains(row.body, w));
        return words.length ? [{ row, words }] : [];
      });
      return { title, hits };
    })
    .filter((g) => g.hits.length)
    .sort((a, b) => b.hits.length - a.hits.length);
}
export function dossier(rows: Statement[], index: Map<number, Connection[]>) {
  const eligible = rows.filter(attributed);
  const contexts = new Map<
    number,
    { direct: Set<number>; indirect: Set<number> }
  >();
  const sources = new Map<string, Statement[]>();
  const distinct = new Set<string>();
  for (const s of eligible) {
    for (const c of index.get(s.id) ?? []) {
      const group = contexts.get(c.hadith) ?? {
        direct: new Set<number>(),
        indirect: new Set<number>(),
      };
      group[c.direct ? "direct" : "indirect"].add(s.id);
      contexts.set(c.hadith, group);
    }
    const ref = s.work
      ? [s.author, s.work].filter(Boolean).join(" · ")
      : s.via
        ? "بواسطة " + s.via
        : s.location
          ? "موضع " + s.location
          : "دون إحالة";
    if (!sources.has(ref)) sources.set(ref, []);
    sources.get(ref)!.push(s);
    distinct.add(
      JSON.stringify([identity(s), comparisonKey(s) ?? s.id, plain(s.body)]),
    );
  }
  return {
    contexts,
    distinct: distinct.size,
    sources: [...sources].sort((a, b) => b[1].length - a[1].length),
    groups: methodGroups(eligible),
  };
}
export function peerContexts(selected: Statement[], pool: Statement[]) {
  const keys = new Set(selected.map(comparisonKey).filter(Boolean));
  const self = new Set(selected.map(identity));
  const peers = pool.filter(
    (r) => !self.has(identity(r)) && keys.has(comparisonKey(r)),
  );
  return directory(peers)
    .map((p) => {
      const other = peers.filter((s) => identity(s) === p.key);
      const shared = new Set(other.map(comparisonKey));
      return {
        ...p,
        other,
        subjects: shared.size,
        mine: selected.filter((s) => shared.has(comparisonKey(s))),
      };
    })
    .sort((a, b) => b.subjects - a.subjects);
}
export type Baseline = Record<string, string>;
export function updates(before: Baseline, now: Baseline) {
  const keys = Object.keys(now);
  return {
    added: keys.filter((k) => !Object.hasOwn(before, k)),
    changed: keys.filter(
      (k) => Object.hasOwn(before, k) && before[k] !== now[k],
    ),
    missing: Object.keys(before).filter((k) => !Object.hasOwn(now, k)),
  };
}

// Breadth is measured by distinct subjects, not by the number of routes
// containing a narrator. Separate explicit restrictions from simple word hits.
export function terminology(rows: Statement[]) {
  const source = rows.filter(attributed);
  const phrases = new Set([...vocabulary, ...themes.flatMap((t) => t.terms)]);
  return [...phrases]
    .flatMap((term) => {
      const hits = source.filter((r) => contains(r.body, term));
      if (!hits.length) return [];
      const subjects = new Set(
        hits
          .filter((s) => s.subject != null)
          .map((s) => JSON.stringify([s.kind, s.subject])),
      );
      const qualified = hits.filter(
        (s) => s.teacher != null || markers.some((m) => contains(s.body, m)),
      );
      return [
        {
          term,
          hits,
          subjects: subjects.size,
          qualified,
          locations: new Set(hits.map((r) => r.location).filter(Boolean)).size,
        },
      ];
    })
    .sort((a, b) => b.subjects - a.subjects || b.hits.length - a.hits.length);
}
