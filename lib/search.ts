// البحث عن طرق حديث في مكتبة النصوص — مطابق لـ corpus/search.py (التجربة الأولى: 25 من 26 طريقًا)
// 1) تشابه المتن موزونًا بندرة الكلمات  2) التوسيع بأسماء أعلى الإسناد  3) الجوار في الباب
import { sql } from "./db";
import { norm, words } from "./arabic";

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

const like = (w: string) => "%" + w.replace(/[%_\\]/g, "\\$&") + "%";

export async function searchRoutes(seed: string, opts = { t1: 0.6, t2: 0.4, t3: 0.4, maxNameDf: 400 }) {
  const seedW = [...new Set(words(norm(seed)))];
  if (!seedW.length) return { seedW, names: [] as string[], hits: [] as Hit[], idf: {} as Record<string, number> };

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
  let names = [...nameCount.keys()];
  if (names.length) {
    const dfs = await sql`select nm, (select count(*) from takhrij.corpus_segments s where s.isnad like '%' || nm || '%')::int as df
      from unnest(${names}::text[]) nm`;
    names = dfs.filter((d) => d.df > 0 && d.df <= opts.maxNameDf).map((d) => d.nm as string);
  }
  if (names.length) {
    const cand2 = (await sql`select ${COLS} from ${FROM} where s.isnad like any(${names.map(like)})`) as unknown as Row[];
    for (const r of cand2) {
      if (hits.has(r.id)) continue;
      const c = coverage(r);
      if (c >= opts.t2) {
        const shared = names.filter((nm) => (r.isnad || "").includes(nm)).slice(0, 3);
        hits.set(r.id, { ...r, why: "إسناد: " + shared.join("، "), stage: 2, coverage: c });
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
      if (c >= opts.t3 || (shared.length && c >= 0.15))
        hits.set(r.id, { ...r, why: "جوار في الباب" + (shared.length ? ": " + shared.slice(0, 2).join("، ") : ""), stage: 3, coverage: c });
    }
  }

  const list = [...hits.values()].sort((a, b) => a.book_id - b.book_id || a.rseq - b.rseq || a.sseq - b.sseq);
  return { seedW, names, hits: list, idf };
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
