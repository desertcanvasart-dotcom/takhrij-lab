// البحث عن طرق حديث في مكتبة النصوص — مطابق لـ corpus/search.py (التجربة الأولى: 25 من 26 طريقًا)
// 1) تشابه المتن موزونًا بندرة الكلمات  2) التوسيع بأسماء أعلى الإسناد  3) الجوار في الباب
import { sql } from "./db";
import { norm, words } from "./arabic";
import { getRijal } from "./rijal";

export type Hit = {
  id: number; record_id: number; book_id: number; book: string; author: string | null;
  hadith_no: string | null; volume: number | null; page: number | null; rseq: number; sseq: number;
  isnad: string | null; matn: string | null; chain: { phrase: string | null; name: string }[];
  why: string; stage: 1 | 2 | 3; coverage: number;
};
type Row = Omit<Hit, "why" | "stage" | "coverage">;

const COLS = sql`s.id, s.record_id, r.book_id, b.title as book, b.author, r.hadith_no, r.volume, r.page,
  r.seq as rseq, s.seq as sseq, s.isnad, s.matn, s.chain`;
const FROM = sql`takhrij.corpus_segments s join takhrij.corpus_records r on r.id = s.record_id
  join takhrij.corpus_books b on b.id = r.book_id`;

// كل الأسانيد في الذاكرة لحساب ندرة الأسماء بسرعة (نحو 55 ألف سطر)
const gi = globalThis as unknown as { isnads?: Promise<string[]> };
function allIsnads() {
  if (!gi.isnads) gi.isnads = sql`select coalesce(isnad, '') as i from takhrij.corpus_segments`.then((r) => r.map((x) => x.i as string))
    .catch((e) => { gi.isnads = undefined; throw e; });
  return gi.isnads;
}

const like = (w: string) => "%" + w.replace(/[%_\\]/g, "\\$&") + "%";

export async function searchRoutes(seed: string, opts = { t1: 0.6, t2: 0.4, t3: 0.4, maxNameDf: 400 }) {
  const seedW = [...new Set(words(norm(seed)))];
  if (!seedW.length) return { seedW, names: [] as string[], aliases: [] as string[], hits: [] as Hit[], idf: {} as Record<string, number> };

  const [{ n }] = await sql`select count(*)::int as n from takhrij.corpus_segments`;
  const dfRows = await sql`select word, df from takhrij.corpus_word_df where word = any(${seedW})`;
  const df = new Map<string, number>(dfRows.map((r) => [r.word as string, r.df as number]));
  const idf: Record<string, number> = {};
  for (const w of seedW) idf[w] = Math.log((n + 1) / ((df.get(w) ?? 0) + 1));
  const total = seedW.reduce((a, w) => a + idf[w], 0);

  const wordSet = (row: Row) => new Set(words(row.matn || row.isnad || ""));
  const coverage = (row: Row) => {
    const ws = wordSet(row);
    return seedW.reduce((a, w) => a + (ws.has(w) ? idf[w] : 0), 0) / total;
  };

  const hits = new Map<number, Hit>();

  // 1) المتن: كل موضع يبلغ العتبة لا بد أن يحوي كلمة من الكلمات الأندر
  const byIdf = [...seedW].sort((a, b) => idf[b] - idf[a]);
  const must: string[] = [];
  let rest = total;
  for (const w of byIdf) {
    if (rest < opts.t1 * total) break;
    must.push(w); rest -= idf[w];
  }
  const cand1 = (await sql`select ${COLS} from ${FROM}
    where coalesce(nullif(s.matn, ''), s.isnad) like any(${must.map(like)})`) as unknown as Row[];
  for (const r of cand1) {
    const c = coverage(r);
    if (c >= opts.t1) hits.set(r.id, { ...r, why: "تشابه المتن", stage: 1, coverage: c });
  }

  // 2) الإسناد: أعلى الإسناد (الثلاثة الأقرب إلى الصحابي) في المواضع المعثور عليها
  const nameCount = new Map<string, number>();
  for (const h of hits.values()) {
    const ch = (h.chain || []).map((l) => l.name).filter((x) => x !== "ﷺ" && x !== "ح");
    for (const nm of ch.slice(-3)) if (nm.split(" ").length <= 4 && nm.length >= 6) nameCount.set(nm, (nameCount.get(nm) ?? 0) + 1);
  }
  const isnads = await allIsnads();
  const dfOf = async (list: string[]) => {
    const m = new Map<string, number>();
    for (const nm of list) { let k = 0; for (const t of isnads) if (t.includes(nm)) k++; m.set(nm, k); }
    return m;
  };
  const nameDf = await dfOf([...nameCount.keys()]);
  let names = [...nameCount.keys()].filter((nm) => { const d = nameDf.get(nm) ?? 0; return d > 0 && d <= opts.maxNameDf; });

  // أسماء أخرى للراوي نفسه من قاعدة الرواة: «أبو حاجب» = «سوادة بن عاصم العنزي»
  const aliasOf = new Map<string, string>();
  try {
    const R = await getRijal();
    for (const h of hits.values()) {
      const ch = (h.chain || []).map((l) => l.name.split(" / ")[0]).filter((x) => x !== "ﷺ" && x !== "ح");
      const res = R.resolve(ch);
      ch.forEach((nm, k) => {
        if (k < ch.length - 3 || !res[k].length || !names.includes(nm)) return;
        const id = res[k][0].id;
        for (const f of R.forms.get(id) ?? []) {
          if (f.split(" ").length >= 2 && !f.startsWith("ابن ") && f !== nm && !aliasOf.has(f)) aliasOf.set(f, `${nm} = ${R.label(id)}`);
        }
      });
    }
  } catch { /* قاعدة الرواة غير محمّلة بعد: نكمل بدونها */ }
  const aliasDf = await dfOf([...aliasOf.keys()]);
  const aliases = [...aliasOf.keys()].filter((a) => !names.includes(a) && (aliasDf.get(a) ?? 0) > 0 && (aliasDf.get(a) ?? 0) <= opts.maxNameDf);
  names = [...names, ...aliases];
  const dfAny = (nm: string) => aliasDf.get(nm) ?? nameDf.get(nm) ?? 999;
  const tag = (nm: string) => (aliasOf.has(nm) && !nameCount.has(nm) ? `${nm} (${aliasOf.get(nm)})` : nm);

  if (names.length) {
    const cand2 = (await sql`select ${COLS} from ${FROM} where s.isnad like any(${names.map(like)})`) as unknown as Row[];
    for (const r of cand2) {
      if (hits.has(r.id)) continue;
      const c = coverage(r);
      if (c >= opts.t2) {
        const shared = names.filter((nm) => (r.isnad || "").includes(nm)).slice(0, 3);
        hits.set(r.id, { ...r, why: "إسناد: " + shared.map(tag).join("، "), stage: 2, coverage: c });
      }
    }
  }

  // 3) الجوار في الباب
  const around = [...hits.values()].flatMap((h) => [-2, -1, 1, 2].map((d) => `${h.book_id}:${h.rseq + d}`));
  if (around.length) {
    const cand3 = (await sql`select ${COLS} from ${FROM}
      where (r.book_id::text || ':' || r.seq::text) = any(${[...new Set(around)]})`) as unknown as Row[];
    for (const r of cand3) {
      if (hits.has(r.id)) continue;
      const c = coverage(r);
      const shared = names.filter((nm) => (r.isnad || "").includes(nm));
      const rarest = shared.length ? Math.min(...shared.map(dfAny)) : 999;
      // راوٍ نادر من أعلى الإسناد بجوار موضع معثور عليه: يُقترح ولو اختلف اللفظ (كالموقوف المحكي)
      if (c >= opts.t3 || (shared.length && c >= 0.15) || (shared.length && rarest <= 30))
        hits.set(r.id, { ...r, why: "جوار في الباب" + (shared.length ? ": " + shared.slice(0, 2).map(tag).join("، ") : ""), stage: 3, coverage: c });
    }
  }

  const list = [...hits.values()].sort((a, b) => a.book_id - b.book_id || a.rseq - b.rseq || a.sseq - b.sseq);
  return { seedW, names: names.filter((n) => !aliasOf.has(n) || nameCount.has(n)), aliases: aliases.map(tag), hits: list, idf };
}

export async function getRecord(id: number) {
  const [rec] = await sql`select r.*, b.title as book, b.author, b.editor, b.publisher, b.edition_no, b.uri
    from takhrij.corpus_records r join takhrij.corpus_books b on b.id = r.book_id where r.id = ${id}`;
  if (!rec) return null;
  const segs = await sql`select id, seq, isnad, matn, chain from takhrij.corpus_segments where record_id = ${id} order by seq`;
  const [prev] = await sql`select id from takhrij.corpus_records where book_id = ${rec.book_id} and seq < ${rec.seq} order by seq desc limit 1`;
  const [next] = await sql`select id from takhrij.corpus_records where book_id = ${rec.book_id} and seq > ${rec.seq} order by seq limit 1`;
  return { rec, segs, prev: prev?.id as number | undefined, next: next?.id as number | undefined };
}

export async function getBooks() {
  return sql`select b.id, b.title, b.author, b.editor, b.publisher, b.edition_no,
    (select count(*) from takhrij.corpus_records r where r.book_id = b.id)::int as records
    from takhrij.corpus_books b order by b.author_death nulls last, b.id`;
}

export async function findByNumber(bookId: number, no: string) {
  const [r] = await sql`select id from takhrij.corpus_records where book_id = ${bookId} and hadith_no = ${no} order by seq limit 1`;
  return r?.id as number | undefined;
}

// ---------------------------------------------------------------- الرواة
export async function getRawi(id: number) {
  const [r] = await sql`select * from takhrij.rijal_narrators where id = ${id}`;
  if (!r) return null;
  const links = await sql`select l.role, l.name_norm, l.linked_id, n.grade from takhrij.rijal_links l
    left join takhrij.rijal_narrators n on n.id = l.linked_id where l.narrator_id = ${id} order by l.role, l.seq`;
  const notes = await sql`select text from takhrij.rijal_notes where narrator_id = ${id} order by seq`;
  const forms = await sql`select form, kind from takhrij.rijal_aliases where narrator_id = ${id} order by length(form) desc`;
  return { r, links, notes, forms };
}

export async function findRawi(q: string) {
  const { canon } = await import("./rijal");
  const c = canon(q);
  if (!c) return [];
  return sql`select n.id, n.nasab, n.kunyas, n.nisbas, n.grade, n.tabaqa, n.codes, n.heading
    from takhrij.rijal_narrators n
    where n.id in (select narrator_id from takhrij.rijal_aliases where form = ${c} or form like ${c + " %"})
       or n.heading like ${"%" + q.trim() + "%"}
    order by (select count(*) from takhrij.rijal_links l where l.narrator_id = n.id) desc limit 60`;
}
