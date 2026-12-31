// تعريف رواة الإسناد من قاعدة الرواة (تهذيب الكمال + التقريب) — مطابق لـ corpus/identify.py
// تُحمَّل القاعدة مرة واحدة في ذاكرة الخادم (نحو 70 ألف صورة اسم و145 ألف صلة شيخ/تلميذ).
import { sql } from "./db";
import { norm } from "./arabic";
import { deathYear, gradeFromText, tabaqaFromText } from "./grade";

export function canon(s: string): string {
  let t = norm(s);
  t = t.replace(/(?<=\S) ابن (?=\S)/g, " بن ");
  t = t.replace(/^(ابي|ابا) /, "ابو ");
  t = t.replace(/(?<!\S)(ابي|ابا)(?=\s)/g, "ابو");
  return t.trim();
}

/** عبارات التقريب في الاختلاط والتغير والتدليس، كما وردت */
function flagsOf(text: string | null): string[] {
  if (!text) return [];
  const w = text.split(/\s+/);
  const out: string[] = [];
  const STOPW = /^(?:من|مات|ع|خ|م|د|ت|س|ق|4)$/;
  w.forEach((x, i) => {
    if (!/اختلط|اختلاط|تغي[ّ]?ر|يدلس|دلس|مدلس|التدليس/.test(x)) return;
    let a = i; while (a > 0 && i - a < 4 && !/^(?:ثقة|صدوق|ضعيف|مقبول|لين|إمام|حافظ)$/.test(w[a])) a--;
    let b = i + 1; while (b < w.length && b - i < 6 && !(STOPW.test(w[b]) && /^(?:من|مات)$/.test(w[b]))) b++;
    const t = w.slice(a, b).join(" ").replace(/[،.]+$/, "").replace(/^.*?الطبقة \S+ /, "");
    if (!out.some((o) => o.includes(t) || t.includes(o))) out.push(t);
  });
  return out;
}

type N = { id: number; nasab: string; kunyas: string[]; nisbas: string[]; grade: string | null; tabaqa: string | null; death: number | null; flags: string[] };
export type Ranked = { id: number; score: number; evidence: string[] }[];

class Rijal {
  n = new Map<number, N>();
  byForm = new Map<string, Set<number>>();
  forms = new Map<number, Set<string>>();
  sh = new Map<number, string[]>();
  tl = new Map<number, string[]>();
  shIds = new Map<number, Set<number>>();
  tlIds = new Map<number, Set<number>>();
  size = new Map<number, number>();

  private addForm(id: number, f: string) {
    if (!this.byForm.has(f)) this.byForm.set(f, new Set());
    this.byForm.get(f)!.add(id);
    if (!this.forms.has(id)) this.forms.set(id, new Set());
    this.forms.get(id)!.add(f);
  }

  async load() {
    const ns = await sql`select id, nasab, kunyas, nisbas, grade, tabaqa, taqrib_text from takhrij.rijal_narrators`;
    for (const r of ns) {
      const tabaqa = r.tabaqa || tabaqaFromText(r.taqrib_text);
      const grade = r.grade || gradeFromText(r.taqrib_text);
      this.n.set(r.id, { id: r.id, nasab: r.nasab ?? "", kunyas: r.kunyas ?? [], nisbas: r.nisbas ?? [], grade, tabaqa, death: deathYear(r.taqrib_text, tabaqa), flags: flagsOf(r.taqrib_text) });
    }
    const al = await sql`select narrator_id, form from takhrij.rijal_aliases`;
    for (const a of al) this.addForm(a.narrator_id, canon(a.form));
    for (const r of this.n.values()) for (const part of r.nasab.split(" بن ").slice(1, 3)) this.addForm(r.id, "ابن " + canon(part));
    const ls = await sql`select narrator_id, role, name_norm, linked_id from takhrij.rijal_links`;
    for (const l of ls) {
      const isSh = l.role === "شيخ";
      const m = isSh ? this.sh : this.tl;
      if (!m.has(l.narrator_id)) m.set(l.narrator_id, []);
      m.get(l.narrator_id)!.push(canon(l.name_norm));
      if (l.linked_id) {
        const mi = isSh ? this.shIds : this.tlIds;
        if (!mi.has(l.narrator_id)) mi.set(l.narrator_id, new Set());
        mi.get(l.narrator_id)!.add(l.linked_id);
      }
    }
    for (const id of this.n.keys()) this.size.set(id, (this.sh.get(id)?.length ?? 0) + (this.tl.get(id)?.length ?? 0));
    return this;
  }

  candidates(mention: string, limit = 40): number[] {
    let m = canon(mention).replace(/^(?:هو|يعني)\s+/, "").replace(/\s+(?:يعني|وهو|هو)\s+/g, " ");
    if (!m || m === "ﷺ" || /^(?:رجل|رجلا|امراه|شيخ|بعض|عن رجل)(?:\s|$)/.test(m)) return [];
    if (["ابيه", "جده", "عمه", "امه"].includes(m)) return [];
    let c = new Set(this.byForm.get(m) ?? []);
    if (!c.size && m.startsWith("ال")) c = new Set(this.byForm.get(m.slice(2)) ?? []);
    if (!c.size && !m.startsWith("ال") && !m.startsWith("ابو") && !m.startsWith("ابن")) c = new Set(this.byForm.get("ال" + m) ?? []);
    if (!c.size) {
      const toks = m.split(" ");
      for (let k = toks.length - 1; k > 0 && !c.size; k--) c = new Set(this.byForm.get(toks.slice(0, k).join(" ")) ?? []);
    }
    return [...c].sort((a, b) => (this.size.get(b) ?? 0) - (this.size.get(a) ?? 0)).slice(0, limit);
  }

  private nameIn(id: number, names: string[] | undefined) {
    const fs = this.forms.get(id);
    return !!fs && !!names && names.some((x) => fs.has(x));
  }

  linked(student: number, teacher: number) {
    if (this.shIds.get(student)?.has(teacher) || this.tlIds.get(teacher)?.has(student)) return 6;
    if (this.nameIn(teacher, this.sh.get(student)) || this.nameIn(student, this.tl.get(teacher))) return 5;
    return 0;
  }

  /** mentions: من شيخ المصنف إلى الصحابي. الحلقة i تلميذ للحلقة i+1 */
  resolve(mentions: string[]): Ranked[] {
    const L = mentions.length;
    const cands = mentions.map((m) => this.candidates(m));
    const prior = cands.map((cs, i) => {
      const o = new Map<number, number>();
      const cm = canon(mentions[i]);
      for (const c of cs) o.set(c, 0.25 * Math.log1p(this.size.get(c) ?? 0) + (this.forms.get(c)?.has(cm) && cm.split(" ").length > 1 ? 0.8 : 0));
      return o;
    });
    const best: Map<number, number>[] = Array.from({ length: L }, () => new Map());
    const back: Map<number, number | null>[] = Array.from({ length: L }, () => new Map());
    for (let i = 0; i < L; i++) {
      if (!cands[i].length && ["ابيه", "جده"].includes(canon(mentions[i])) && i > 0 && best[i - 1].size) {
        for (const p of best[i - 1].keys()) {
          const parts = (this.n.get(p)?.nasab ?? "").split(" بن ");
          if (parts.length > 1)
            for (const c of [...(this.byForm.get(canon(parts.slice(1, 3).join(" بن "))) ?? []), ...(this.byForm.get(canon(parts[1])) ?? [])])
              if (!cands[i].includes(c)) cands[i].push(c);
        }
        for (const c of cands[i]) prior[i].set(c, 0.25 * Math.log1p(this.size.get(c) ?? 0));
      }
      for (const c of cands[i]) {
        if (i > 0 && best[i - 1].size) {
          let bs = -Infinity, bp: number | null = null;
          for (const [p, v] of best[i - 1]) { const s = v + this.linked(p, c); if (s > bs) { bs = s; bp = p; } }
          best[i].set(c, bs + (prior[i].get(c) ?? 0)); back[i].set(c, bp);
        } else { best[i].set(c, prior[i].get(c) ?? 0); back[i].set(c, null); }
      }
    }
    const path: (number | null)[] = Array(L).fill(null);
    let nxt: number | null = null;
    for (let i = L - 1; i >= 0; i--) {
      if (!best[i].size) { nxt = null; continue; }
      let c: number;
      if (nxt !== null && best[i].has(nxt)) c = nxt;
      else c = [...best[i].entries()].sort((a, b) => b[1] - a[1])[0][0];
      path[i] = c; nxt = back[i].get(c) ?? null;
    }
    return cands.map((cs, i) => {
      const r = cs.map((c) => {
        const ev: string[] = [];
        let s = prior[i].get(c) ?? 0;
        if (i > 0 && path[i - 1] && this.linked(path[i - 1]!, c)) { s += 5; ev.push(`تلميذه «${mentions[i - 1]}» في «روى عنه»`); }
        if (i + 1 < L && path[i + 1] && this.linked(c, path[i + 1]!)) { s += 5; ev.push(`شيخه «${mentions[i + 1]}» في «روى عن»`); }
        return { id: c, score: Math.round(s * 100) / 100, evidence: ev };
      });
      r.sort((a, b) => (a.id === path[i] ? -1 : b.id === path[i] ? 1 : b.score - a.score));
      return r;
    });
  }

  label(id: number) {
    const r = this.n.get(id);
    if (!r) return "";
    return [r.nasab, r.nisbas.slice(0, 2).join(" "), r.kunyas[0]].filter(Boolean).join(" ");
  }
  info(id: number) { return this.n.get(id); }
}

const g = globalThis as unknown as { rijal?: Promise<Rijal> };
export function getRijal(): Promise<Rijal> {
  if (!g.rijal) g.rijal = new Rijal().load().catch((e) => { g.rijal = undefined; throw e; });
  return g.rijal;
}

/** يعرّف أسماء إسناد مقطّع: [{phrase,name}] -> لكل حلقة أفضل مرشح أو null */
export async function identifyChain(chain: { phrase: string | null; name: string }[]) {
  const R = await getRijal();
  const idx = chain.map((l, i) => (l.name !== "ﷺ" && l.name !== "ح" ? i : -1)).filter((i) => i >= 0);
  const res = R.resolve(idx.map((i) => chain[i].name.split(" / ")[0]));
  const out: ({ id: number; label: string; grade: string | null; tabaqa: string | null; evidence: string[]; alternatives: number; confirmed: boolean } | null)[] = chain.map(() => null);
  idx.forEach((ci, k) => {
    const r = res[k];
    if (r.length) {
      const inf = R.info(r[0].id)!;
      // مؤكد: يتصل بجاره في الإسناد شيخًا أو تلميذًا، أو اسمه الكامل لا يحتمل غيره.
      // غير المؤكد كثيرًا ما يكون راويًا متأخرًا ليس في التهذيب أصلًا (كشيوخ البيهقي)، فلا يُعرض حكمه.
      const full = canon(chain[ci].name).split(" ").length >= 3;
      const confirmed = r[0].evidence.length > 0 || (r.length === 1 && full);
      out[ci] = { id: r[0].id, label: R.label(r[0].id), grade: inf.grade, tabaqa: inf.tabaqa, evidence: r[0].evidence, alternatives: r.length - 1, confirmed };
    }
  });
  return out;
}

export type Brief = { rid: number | null; grade: string | null; death: number | null; tabaqa: string | null; nisba?: string | null; nisbas?: string[]; flags?: string[] };

/** يربط رواة الباحث (جدول narrators) بتراجم قاعدة الرواة: يعرّف كل إسناد موحَّد ويأخذ الأكثر تكرارًا من التعريفات المؤكدة */
export async function mapNarrators(links: { route_id: number; location_id: number | null; position: number; narrator_id: number; display_name: string }[]) {
  const R = await getRijal();
  const byRoute = new Map<number, typeof links>();
  for (const l of links) if (l.location_id === null) byRoute.set(l.route_id, [...(byRoute.get(l.route_id) ?? []), l]);
  const votes = new Map<number, Map<number, number>>();
  for (const chain of byRoute.values()) {
    chain.sort((a, b) => a.position - b.position);
    const ids = await identifyChain(chain.map((l) => ({ phrase: null, name: l.display_name.includes("النبي") ? "ﷺ" : l.display_name.replace(/\s*\(.*?\)/g, "") })));
    chain.forEach((l, i) => {
      const x = ids[i];
      if (!x || !x.confirmed) return;
      const m = votes.get(l.narrator_id) ?? new Map<number, number>();
      m.set(x.id, (m.get(x.id) ?? 0) + 1);
      votes.set(l.narrator_id, m);
    });
  }
  // لا يُقبل التعريف إلا إذا وافق اسمَ الراوي عند الباحث: صورة من صور اسمه، أو بداية نسبه (فلان بن فلان)
  const names = new Map(links.map((l) => [l.narrator_id, l.display_name]));
  const agrees = (rid: number, display: string) => {
    const d = canon(display.replace(/\s*\(.*?\)/g, ""));
    const fs = R.forms.get(rid);
    if (fs?.has(d)) return true;
    const toks = d.split(" ");
    const nasab = canon(R.info(rid)?.nasab ?? "");
    for (let k = Math.min(toks.length, 5); k >= 3; k--) {
      const part = toks.slice(0, k).join(" ");
      if (part.includes(" بن ") && (nasab.startsWith(part) || fs?.has(part))) return true;
    }
    // «أبو حاجب سوادة بن عاصم»: الكنية ثم الاسم
    const kun = d.match(/^ابو \S+ (.+ بن \S+)/);
    return !!kun && nasab.startsWith(kun[1]);
  };
  const sahaba = new Set((await sql`select id from takhrij.narrators where is_sahabi`).map((r) => r.id as number));
  const out: Record<number, Brief> = {};
  for (const [nid, m] of votes) {
    const rid = [...m.entries()].sort((a, b) => b[1] - a[1]).map(([r]) => r).find((r) => agrees(r, names.get(nid) ?? ""));
    if (!rid) continue;
    const inf = R.info(rid)!;
    out[nid] = { rid, grade: sahaba.has(nid) ? "صحابي" : inf.grade, death: inf.death, tabaqa: inf.tabaqa, nisbas: inf.nisbas, nisba: inf.nisbas.slice(-1)[0] ?? null, flags: inf.flags };
  }
  for (const nid of sahaba) if (names.has(nid) && !out[nid]) out[nid] = { rid: null, grade: "صحابي", death: null, tabaqa: null };
  return out;
}

export async function briefOf(rid: number): Promise<Brief | null> {
  const inf = (await getRijal()).info(rid);
  return inf ? { rid, grade: inf.grade, death: inf.death, tabaqa: inf.tabaqa } : null;
}
