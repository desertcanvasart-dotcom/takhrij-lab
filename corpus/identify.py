"""تعريف رواة الإسناد: لكل اسم كما ورد، من هو في قاعدة الرواة؟

الفكرة: المرشحون من صور الأسماء (الاسم، الكنية، النسبة، الإحالات)، ثم يُختار لكل حلقة
المرشح الذي يتصل بجاريه في الإسناد: شيخُه في «روى عن» وتلميذُه في «روى عنه».
يُحل الإسناد كله دفعة واحدة (Viterbi) لأن تعريف كل راوٍ يعين على تعريف جاره.
"""
import math, re, collections, psycopg
from arabic import norm

KUN_RE = re.compile(r"^(ابي|ابا) ")


def canon(s):
    s = norm(s)
    s = re.sub(r"(?<=\S) ابن (?=\S)", " بن ", s)
    s = KUN_RE.sub("ابو ", s)
    s = re.sub(r"(?<!\S)(ابي|ابا)(?=\s)", "ابو", s)
    return s.strip()


class Rijal:
    def __init__(self, dsn):
        con = psycopg.connect(dsn)
        self.n = {r[0]: r for r in con.execute(
            "select id, nasab, kunyas, nisbas, grade, tabaqa, tk_no, heading, taqrib_no, death from takhrij.rijal_narrators")}
        self.by_form = collections.defaultdict(set)
        self.forms = collections.defaultdict(set)
        for nid, form, kind in con.execute("select narrator_id, form, kind from takhrij.rijal_aliases"):
            f = canon(form)
            self.by_form[f].add(nid); self.forms[nid].add(f)
        # «ابن فلان» بالأب أو الجد (ابن المبارك، ابن عيينة، ابن جريج)
        for nid, r in self.n.items():
            for part in (r[1] or "").split(" بن ")[1:3]:
                f = "ابن " + canon(part)
                self.by_form[f].add(nid); self.forms[nid].add(f)
        self.sh = collections.defaultdict(list); self.tl = collections.defaultdict(list)
        self.sh_ids = collections.defaultdict(set); self.tl_ids = collections.defaultdict(set)
        for nid, role, name, linked in con.execute("select narrator_id, role, name_norm, linked_id from takhrij.rijal_links"):
            (self.sh if role == "شيخ" else self.tl)[nid].append(canon(name))
            if linked:
                (self.sh_ids if role == "شيخ" else self.tl_ids)[nid].add(linked)
        self.size = {nid: len(self.sh[nid]) + len(self.tl[nid]) for nid in self.n}

    # ---------------------------------------------------------------- المرشحون
    def candidates(self, mention, limit=40):
        m = canon(mention)
        m = re.sub(r"^(?:هو|يعني)\s+", "", m)
        m = re.sub(r"\s+(?:يعني|وهو|هو)\s+", " ", m)
        if not m or m == "ﷺ" or re.match(r"^(?:رجل|رجلا|امراه|شيخ|بعض|عن رجل)(?:\s|$)", m):
            return []          # مبهم: لا يُعرَّف من الاسم
        if m in ("ابيه", "جده", "عمه", "امه"):
            return []          # يُعرَّف من نسب التلميذ (انظر resolve)
        c = set(self.by_form.get(m, ()))
        if not c and m.startswith("ال"):          # «المعتمر» = «معتمر»
            c = set(self.by_form.get(m[2:], ()))
        if not c and not m.startswith("ال") and not m.startswith("ابو") and not m.startswith("ابن"):
            c = set(self.by_form.get("ال" + m, ()))
        if not c:
            # «فلان بن فلان الفلاني» قد لا يطابق صورة كاملة: جرّب الأقصر فالأقصر
            toks = m.split()
            for k in range(len(toks) - 1, 0, -1):
                c = set(self.by_form.get(" ".join(toks[:k]), ()))
                if c:
                    break
        return sorted(c, key=lambda x: -self.size[x])[:limit]

    def _name_in(self, nid, names):
        """هل يُذكر الراوي nid في قائمة أسماء (شيوخ أو تلاميذ غيره)؟"""
        fs = self.forms[nid]
        return any(n in fs for n in names)

    def linked(self, student, teacher):
        """قوة الصلة بين تلميذ وشيخ في التهذيب"""
        s = 0.0
        if teacher in self.sh_ids[student] or student in self.tl_ids[teacher]:
            s = 6
        elif self._name_in(teacher, self.sh[student]) or self._name_in(student, self.tl[teacher]):
            s = 5
        return s

    # ---------------------------------------------------------------- الإسناد كله
    def resolve(self, mentions):
        """mentions: أسماء الإسناد بالترتيب من الأدنى (شيخ المصنف) إلى الأعلى (الصحابي).
        الحلقة i تلميذ للحلقة i+1. الناتج لكل حلقة: [(nid, درجة, دليل)] والأول هو الاختيار."""
        L = len(mentions)
        cands = [self.candidates(m) for m in mentions]
        prior = [{c: 0.25 * math.log1p(self.size[c])
                  + (0.8 if canon(mentions[i]) in self.forms[c] and len(canon(mentions[i]).split()) > 1 else 0)
                  for c in cs} for i, cs in enumerate(cands)]
        best = [dict() for _ in range(L)]
        back = [dict() for _ in range(L)]
        for i in range(L):
            if not cands[i] and canon(mentions[i]) in ("ابيه", "جده") and i > 0 and best[i - 1]:
                # «عن أبيه»: أبو التلميذ من نسبه
                for p in best[i - 1]:
                    parts = (self.n[p][1] or "").split(" بن ")
                    if len(parts) > 1:
                        for c in set(self.by_form.get(canon(" بن ".join(parts[1:3])), ())) | set(self.by_form.get(canon(parts[1]), ())):
                            if c not in cands[i]:
                                cands[i].append(c)
                prior[i] = {c: 0.25 * math.log1p(self.size[c]) for c in cands[i]}
            for c in cands[i]:
                if i > 0 and best[i - 1]:
                    sc, bp = max(((best[i - 1][p] + self.linked(p, c), p) for p in best[i - 1]), key=lambda x: x[0])
                    best[i][c] = sc + prior[i][c]; back[i][c] = bp
                else:
                    best[i][c] = prior[i][c]; back[i][c] = None
        path = [None] * L
        nxt = None
        for i in range(L - 1, -1, -1):
            if not best[i]:
                nxt = None; continue
            c = nxt if nxt in best[i] else max(best[i], key=best[i].get)
            path[i] = c
            nxt = back[i][c]
        out = []
        for i in range(L):
            ranked = []
            for c in cands[i]:
                ev, s = [], prior[i].get(c, 0)
                if i > 0 and path[i - 1] and self.linked(path[i - 1], c):
                    s += 5; ev.append("تلميذه " + mentions[i - 1] + " في «روى عنه»")
                if i + 1 < L and path[i + 1] and self.linked(c, path[i + 1]):
                    s += 5; ev.append("شيخه " + mentions[i + 1] + " في «روى عن»")
                ranked.append((c, round(s, 2), ev))
            ranked.sort(key=lambda x: (x[0] != path[i], -x[1]))
            out.append(ranked)
        return out

    def label(self, nid):
        r = self.n[nid]
        k = (" " + r[2][0]) if r[2] else ""
        ns = (" " + " ".join(r[3][:2])) if r[3] else ""
        return f"{r[1]}{ns}{k}"
