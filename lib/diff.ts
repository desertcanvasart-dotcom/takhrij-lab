// Compare words without stemming: particles, articles and negation are evidence.
export type Kind =
  "same" | "spelling" | "only" | "moved" | "replacement" | "space";
export type Tok = { t: string; k: Kind; key: string };
export type Mode = "exact" | "plain" | "alef";
export function tokenize(text: string, mode: Mode): Tok[] {
  return (
    text.match(
      /[\p{L}\p{M}\p{N}\u200b-\u200f]+|[^\p{L}\p{M}\p{N}\u200b-\u200f]+/gu,
    ) ?? []
  ).map((t) => {
    let key = t.normalize("NFC").replace(/[\u200b-\u200f]/g, "");
    if (mode !== "exact") key = key.replace(/[\u0640\u064b-\u0652\u0670]/g, "");
    if (mode === "alef") key = key.replace(/[أإآٱ]/g, "ا");
    if (!/[\p{L}\p{N}]/u.test(key)) key = "";
    return { t, k: key ? "only" : "space", key };
  });
}
export function phraseHits(tokens: Tok[], needle: Tok[]) {
  const words = tokens.filter((t) => t.key),
    query = needle.filter((t) => t.key);
  const hits = new Set<Tok>();
  if (!query.length) return hits;
  for (let i = 0; i <= words.length - query.length; i++) {
    if (query.every((q, j) => words[i + j].key === q.key))
      query.forEach((_, j) => hits.add(words[i + j]));
  }
  return hits;
}
export type Change = { left: string; right: string; kind: Kind };
export function diff(a: string, b: string, mode: Mode = "plain") {
  const left = tokenize(a, mode),
    right = tokenize(b, mode);
  const x = left.filter((t) => t.key),
    y = right.filter((t) => t.key);
  const n = x.length,
    m = y.length;
  // Bound matrix allocation for exceptionally long transcriptions.
  if (!n || !m || n * m > 2000000) return null;
  const l = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      l[i][j] =
        x[i].key === y[j].key
          ? 1 + l[i + 1][j + 1]
          : Math.max(l[i + 1][j], l[i][j + 1]);
  const blocks: { a: Tok[]; b: Tok[] }[] = [];
  let i = 0,
    j = 0,
    start = 0,
    other = 0;
  function flush() {
    if (i > start || j > other)
      blocks.push({ a: x.slice(start, i), b: y.slice(other, j) });
  }
  while (i < n && j < m) {
    if (x[i].key === y[j].key) {
      flush();
      const kind = x[i].t === y[j].t ? "same" : "spelling";
      x[i].k = y[j].k = kind;
      if (kind === "spelling") blocks.push({ a: [x[i]], b: [y[j]] });
      start = ++i;
      other = ++j;
    } else if (l[i + 1][j] >= l[i][j + 1]) i++;
    else j++;
  }
  i = n;
  j = m;
  flush();
  // Each unaligned occurrence can be paired at most once.
  const loose = new Map<string, Tok[]>();
  for (const t of y)
    if (t.k === "only") {
      if (!loose.has(t.key)) loose.set(t.key, []);
      loose.get(t.key)!.push(t);
    }
  for (const t of x)
    if (t.k === "only") {
      const match = loose.get(t.key)?.pop();
      if (match) t.k = match.k = "moved";
    }
  const changes: Change[] = [];
  for (const block of blocks) {
    if (
      block.a.some((t) => t.k === "only") &&
      block.b.some((t) => t.k === "only")
    )
      for (const t of [...block.a, ...block.b])
        if (t.k === "only") t.k = "replacement";
    const render = (ts: Tok[]) => ts.map((t) => t.t).join(" ");
    const kinds = new Set([...block.a, ...block.b].map((t) => t.k));
    changes.push({
      left: render(block.a),
      right: render(block.b),
      kind: kinds.size === 1 ? [...kinds][0] : "replacement",
    });
  }
  return {
    left,
    right,
    changes,
    aligned: l[0][0],
    similarity: Math.round((200 * l[0][0]) / (n + m)),
  };
}

export type LinkRef = {
  route_id: number;
  location_id: number | null;
  narrator_id: number;
  display_name: string;
  position: number;
};
export function tracePeople(
  links: LinkRef[],
  available: Witness[],
  matches: Witness[],
) {
  const known = new Set(available.map((w) => w.route)),
    hits = new Set(matches.map((w) => w.route));
  const people = new Map<
    number,
    { name: string; routes: Set<number>; matched: Set<number> }
  >();
  for (const l of links) {
    if (l.location_id != null || !known.has(l.route_id) || !l.narrator_id)
      continue;
    const person = people.get(l.narrator_id) ?? {
      name: l.display_name,
      routes: new Set<number>(),
      matched: new Set<number>(),
    };
    person.routes.add(l.route_id);
    if (hits.has(l.route_id)) person.matched.add(l.route_id);
    people.set(l.narrator_id, person);
  }
  return [...people.entries()]
    .filter(([, p]) => p.matched.size)
    .sort((a, b) => b[1].matched.size - a[1].matched.size);
}
export type Witness = {
  witnessId?: number;
  key: string;
  route: number;
  slug: string;
  status: string;
  label: string;
  raw: string;
  matn: string;
  omitted: string;
  death: number | null;
  summary: boolean;
  excluded: boolean;
};
type Source = {
  route_id: number;
  location_id: number;
  superseded?: boolean;
  author_death?: number;
  transcriptions?: {
    id: number;
    raw: string;
    matn: string | null;
    omitted: string | null;
  }[];
};
export function readings(
  routes: {
    id: number;
    slug: string;
    status: string | null;
    wording: string | null;
    usable?: string;
  }[],
  sources: (Source & Record<string, unknown>)[],
) {
  const result: Witness[] = [];
  for (const r of routes) {
    const base = {
      route: r.id,
      slug: r.slug,
      status: r.status ?? "",
      excluded: r.usable === "لا يُستشهد به",
    };
    if (r.wording?.trim())
      result.push({
        ...base,
        key: "route-" + r.id,
        matn: r.wording,
        raw: "",
        summary: true,
        label: "صياغة الطريق",
        omitted: "",
        death: null,
      });
    for (const s of sources) {
      if (s.route_id !== r.id || s.superseded) continue;
      for (const w of s.transcriptions ?? []) {
        if (!w.raw?.trim() && !w.matn?.trim()) continue;
        const label = [
          s.author,
          s.work,
          s.cited_as,
          [s.volume, s.page].filter(Boolean).join("/"),
          s.hadith_no,
          s.edition,
          "شاهد " + w.id,
        ]
          .filter(Boolean)
          .join(" · ");
        result.push({
          ...base,
          key: r.id + "-" + w.id,
          witnessId: w.id,
          summary: false,
          label,
          raw: w.raw ?? "",
          matn: w.matn ?? "",
          omitted: w.omitted ?? "",
          death: s.author_death ?? null,
        });
      }
    }
  }
  return result;
}
