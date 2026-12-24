"""البحث الآلي عن طرق حديث في مكتبة النصوص.

المرحلة 1: تشابه المتن مع متن البذرة (كلمات مميزة موزونة بندرتها).
المرحلة 2: توسيع بالإسناد: كل موضع في إسناده راوٍ من رواة المرحلة 1 النادرين، ومتنه يشترك مع البذرة.
المرحلة 3: الجوار في الباب: ما حول المواضع المعثور عليها في الكتاب نفسه.
كل نتيجة معها سبب ظهورها. الأداة تقترح، والباحث يقبل أو يرفض."""
import math, re, sys, json, collections, psycopg
from arabic import norm

PREFIX = re.compile(r"^(?:وب|فب|ول|فل|وال|فال|بال|كال|لل|ال|و|ف|ب|ل)(?=\S{3,})")
STOP = set("ان عن قال من في علي الي ما لا او ثم هذا هذه ذلك كان قد هو هي اذا ﷺ رسول الله النبي حديث رواه".split())

def stem(w):
    return PREFIX.sub("", w)

def words(t):
    return [stem(w) for w in t.split() if w not in STOP and len(w) > 1]

class Searcher:
    def __init__(self, dsn, books=None, rijal=True):
        self.con = psycopg.connect(dsn)
        self.rijal = None
        if rijal:
            from identify import Rijal
            self.rijal = Rijal(dsn)
        q = """select s.id, r.id, b.id, b.title, r.hadith_no, r.volume, r.page, r.seq, s.seq, s.isnad, s.matn
               from takhrij.corpus_segments s join takhrij.corpus_records r on r.id=s.record_id
               join takhrij.corpus_books b on b.id=r.book_id"""
        from arabic import chain_of
        self.rows = [tuple(r) + (chain_of(r[9], r[10]),) for r in
                     self.con.execute(q + (" where b.id = any(%s)" if books else ""), (books,) if books else ()).fetchall()]
        self.df = collections.Counter()
        self.mw = []
        for row in self.rows:
            ws = set(words(row[10] or self._body(row)))
            self.mw.append(ws)
            self.df.update(ws)
        self.N = len(self.rows)
        self.by_rec = collections.defaultdict(list)
        self.by_bookseq = {}
        for i, row in enumerate(self.rows):
            self.by_rec[row[1]].append(i)
            self.by_bookseq.setdefault((row[2], row[7]), []).append(i)

    @staticmethod
    def _body(row):
        # إن لم يُفصل المتن (كالموقوفات) فنقارن بالنص كله
        return (row[9] or "")

    def idf(self, w):
        return math.log((self.N + 1) / (self.df.get(w, 0) + 1))

    def coverage(self, seed_w, i):
        tot = sum(self.idf(w) for w in seed_w)
        return sum(self.idf(w) for w in seed_w if w in self.mw[i]) / tot if tot else 0

    def run(self, seed_matn, t1=0.6, t2=0.4, t3=0.4, max_name_df=400, feedback=True):
        seed_w = set(words(norm(seed_matn)))
        hits = {}
        # 1. المتن
        for i in range(self.N):
            c = self.coverage(seed_w, i)
            if c >= t1:
                hits[i] = ("متن", c)
        # 1ب. متون المواضع شديدة الشبه بذرةٌ ثانية (لالتقاط الألفاظ الأخرى للحديث نفسه)
        if feedback:
            extra = {}
            for i, (why, c) in list(hits.items()):
                if c < 0.8:
                    continue
                sw = set(words(self.rows[i][10] or ""))
                for j in range(self.N):
                    if j not in hits and j not in extra:
                        c2 = self.coverage(sw, j)
                        if c2 >= 0.6:
                            extra[j] = (f"متن قريب من {self.rows[i][3][:12]} {self.rows[i][4]}", self.coverage(seed_w, j))
            hits.update(extra)
        # 2. الإسناد: أسماء نادرة من أسانيد المرحلة 1
        names = collections.Counter()
        # نأخذ أعلى الإسناد فقط (الثلاثة الأقرب إلى الصحابي): هناك يكون المدار، لا عند شيوخ المصنف
        for i in list(hits):
            ch = [l["name"] for l in (self.rows[i][11] or []) if l["name"] != "ﷺ"]
            for nm in ch[-3:]:
                if len(nm.split()) <= 4:
                    names[nm] += 1
        name_df = {nm: sum(1 for r in self.rows if nm in (r[9] or "")) for nm in names}
        rare = [nm for nm in names if 0 < name_df[nm] <= max_name_df and len(nm) >= 6]
        # أسماء أخرى للراوي نفسه من قاعدة الرواة (تهذيب الكمال): أبو حاجب = سوادة بن عاصم العنزي
        aliases = {}
        if self.rijal:
            for i in list(hits):
                ch = [l["name"] for l in (self.rows[i][11] or []) if l["name"] not in ("ﷺ", "ح")]
                res = self.rijal.resolve(ch)
                for nm, ranked in list(zip(ch, res))[-3:]:
                    if not ranked or nm not in rare:
                        continue
                    nid = ranked[0][0]
                    for f in self.rijal.forms[nid]:
                        if len(f.split()) >= 2 and not f.startswith("ابن ") and f != nm:
                            aliases.setdefault(f, f"{nm} = {self.rijal.label(nid)}")
        for nid, form in ([] if self.rijal else self.con.execute(
                "select n.id, n.display_name from takhrij.narrators n union select narrator_id, form from takhrij.narrator_names")):
            f = norm(form)
            for nm in rare:
                core = re.sub(r"^(ابي|ابا|ابو) ", "ابو ", nm)
                if len(core) >= 6 and core in f:
                    for part in re.split(r"(?<=\S) (?=ابو )", f) + [re.sub(r"^ابو \S+ ", "", f)]:
                        part = part.strip()
                        if len(part) >= 6 and part != core:
                            aliases[part] = nm
        alias_df = {a: sum(1 for r in self.rows if a in (r[9] or "")) for a in aliases}
        rare_all = rare + [a for a in aliases if a not in rare and 0 < alias_df[a] <= max_name_df]
        for i in range(self.N):
            if i in hits:
                continue
            isn = self.rows[i][9] or ""
            hit_names = [nm for nm in rare_all if nm in isn]
            if hit_names:
                c = self.coverage(seed_w, i)
                if c >= t2:
                    tag = "، ".join(h if h not in aliases else f"{h} ({aliases[h]})" for h in hit_names[:3])
                    hits[i] = ("إسناد: " + tag, c)
        # 3. الجوار في الباب
        for i in list(hits):
            b, seq = self.rows[i][2], self.rows[i][7]
            for d in (-2, -1, 1, 2):
                for j in self.by_bookseq.get((b, seq + d), []):
                    if j not in hits:
                        c = self.coverage(seed_w, j)
                        isn = self.rows[j][9] or ""
                        shared = [nm for nm in rare_all if nm in isn]
                        rarest = min((alias_df.get(nm) or name_df.get(nm) or 999) for nm in shared) if shared else 999
                        # راوٍ نادر من أعلى الإسناد بجوار موضع معثور عليه: يُقترح ولو اختلف اللفظ (كالموقوف المحكي)
                        if c >= t3 or (shared and c >= 0.15) or (shared and rarest <= 30):
                            hits[j] = ("جوار في الباب" + (": " + "، ".join(shared[:2]) if shared else ""), c)
        return seed_w, rare_all, hits

if __name__ == "__main__":
    s = Searcher(sys.argv[1])
    seed_w, rare, hits = s.run(sys.argv[2])
    print("كلمات البذرة:", seed_w)
    print("أسماء التوسيع:", rare)
    for i, (why, c) in sorted(hits.items(), key=lambda kv: (s.rows[kv[0]][2], s.rows[kv[0]][7])):
        r = s.rows[i]
        print(f"{r[3][:22]:22} {r[4]:>6} {r[5]}/{r[6]}  {c:.2f}  {why[:40]:40} | {(r[10] or '')[:60]}")
