"""قاعدة الرواة: تهذيب الكمال (الأسماء، الشيوخ، التلاميذ، الأقوال) + تقريب التهذيب (الحكم والطبقة).

python3 rijal.py DATABASE_URL tahdhib_kamal_file taqrib_file
"""
import re, sys, json, collections, psycopg
from arabic import norm

DIG = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def clean(s):
    s = re.sub(r"PageV\d+P\d+|ms\d+|~~", " ", s)
    s = re.sub(r"\(\s*[0-9٠-٩]+\s*\)", " ", s)          # أرقام الحواشي
    return re.sub(r"\s+", " ", s).strip()


def strip_codes(s):
    # رموز الكتب بين قوسين: (خ م) (4) (سي) ...
    return re.sub(r"\([^()]{0,25}\)", " ", s)


# ------------------------------------------------------------------ تهذيب الكمال
MAIN = re.compile(r"^### \$ ?([0-9٠-٩]+)\s*-?\s*(.*)$")
CODES = re.compile(r"^([خمدتسقعبفكنيلرجزص4 ]{1,24}):\s*(.*)$")
XREF = re.compile(r"^### \$\$\$\s*[•\-]?\s*([^:]*?):\s*(.*)$")


def tk_entries(path):
    """يعيد قائمة التراجم: رقم، رموز، الترويسة، أسطر المتن."""
    lines = open(path, encoding="utf-8").read().split("#META#Header#End#", 1)[-1].split("\n")
    cur = None
    out = []
    for ln in lines:
        if ln.startswith("### "):
            if cur:
                out.append(cur)
            cur = None
            m = MAIN.match(ln)
            if m:
                rest = m.group(2)
                c = CODES.match(rest)
                codes, head = (c.group(1).strip(), c.group(2)) if c else ("", rest)
                if re.match(r"^(?:تمييز|ومن الاوهام|ومن الأوهام)", head):
                    continue
                cur = {"kind": "main", "no": int(m.group(1).translate(DIG)), "codes": codes, "head": head, "body": []}
                continue
            m = XREF.match(ln) if ln.startswith("### $$$") else None
            if m:
                cur = {"kind": "xref", "no": None, "codes": m.group(1).strip(" .•-"), "head": m.group(2), "body": []}
                continue
            if ln.startswith("### $$$"):
                cur = {"kind": "xref", "no": None, "codes": "", "head": ln[7:], "body": []}
            continue
        if cur is None:
            continue
        if ln.startswith("~~"):
            if cur["body"]:
                cur["body"][-1] += " " + ln[2:]
            else:
                cur["head"] += " " + ln[2:]
        elif ln.startswith("# "):
            # فاصل الصفحات يقطع القوائم الطويلة: ما لم ينته السطر السابق بنقطة فهذا تتمته
            if cur["body"] and not re.search(r"[.:؟]\s*(?:PageV\d+P\d+)?\s*$", cur["body"][-1]):
                cur["body"][-1] += " " + ln[2:]
            else:
                cur["body"].append(ln[2:])
    if cur:
        out.append(cur)
    return out


NAMES_SPLIT = re.compile(r"\s*،\s*|\s*,\s*")
REL_PREFIX = re.compile(r"^(?:و)?(?:ابيه|امه|جده|جدته|عمه|خاله|اخيه|اخته|ابنه|ابنته|ابني|زوجته|مولاه|مولاته|ابن عمه|ابن اخيه|ابن اخته)\s+")


def split_names(s):
    """«روى عن: فلان (خ م) ، وفلان ، وأبيه فلان» -> أسماء مطبّعة"""
    s = strip_codes(clean(s))
    s = re.split(r"\s(?:قال|وقال|وذكره|ذكره|وفي ترجمة|وكان)\s", s)[0]
    out = []
    for part in NAMES_SPLIT.split(s):
        p = norm(part)
        p = re.sub(r"^و(?=\S{2,})", "", p) if not p.startswith("واصل") and not p.startswith("وكيع") and not p.startswith("وهب") and not p.startswith("وضاح") and not p.startswith("وبره") and not p.startswith("واقد") and not p.startswith("وابصه") and not p.startswith("وحشي") and not p.startswith("ورقاء") and not p.startswith("وردان") and not p.startswith("وهيب") and not p.startswith("وائل") else p
        p = REL_PREFIX.sub("", p)
        # «الحكم بن الأقرع وهو ابن عمرو الغفاري» -> الاسمان كلاهما
        alt = re.search(r"\sوهو ابن\s+(.+)$", p)
        if alt and " " in p:
            ism0 = p.split(" بن ")[0]
            q = (ism0 + " بن " + alt.group(1)).strip()
            if 2 < len(q) < 80:
                out.append(q)
        p = re.split(r"\s(?:وهو|وهي|ان كان|ويقال|ان صح|على خلاف|في حديث|مرسل|ولم يدركه|ولم يسمع)\b", p)[0]
        p = re.sub(r"\s+(?:مرسلا|مرسل|ان كان محفوظا|وقيل.*)$", "", p).strip()
        if 2 < len(p) < 80 and not p.startswith("جماعه") and p not in ("غيرهم", "وغيرهم", "جماعه"):
            out.append(p)
    return out


NISBA_STOP = {"الله", "الرحمن", "العزيز", "الملك", "الواحد", "الرحيم", "القدوس", "السلام", "الوهاب", "الحميد", "المجيد",
              "الكريم", "الاعلي", "الجبار", "الصمد", "الغفار", "الحق", "القاهر", "الخالق", "الباقي", "الوارث", "الاعلى",
              "الكبير", "الصغير", "الاكبر", "الاصغر", "الحافظ"}


KUN = ("ابو", "ابي", "ابا", "ام")
COMPOUND = ("عبد", "عبيد")


def parse_name(head):
    """الترويسة -> الاسم والنسب والكنية والنسبة"""
    h = norm(strip_codes(clean(head)))
    h = re.sub(r"(?<=\S) ابن (?=\S)", " بن ", h)
    h = re.split(r"\s(?:ويقال|وقيل|يقال|يعرف|المعروف|صاحب|نزيل|مولي|مولاهم|حليف|والد|اخو|ابن اخي|ابن اخت|من ولد|من اهل|سكن|هو|اسمه)\b", h)[0]
    toks = h.split()
    units, kunyas, nisbas = [], [], []
    i = 0
    def take(i):
        """وحدة اسم: «عبد الله»، «أبي بكر»، «أبي عبد الله»"""
        t = toks[i]; j = i + 1
        if t in COMPOUND and j < len(toks):
            return t + " " + toks[j], j + 1
        if t in KUN and j < len(toks):
            u = t + " " + toks[j]; j += 1
            if toks[j - 1] in COMPOUND and j < len(toks):
                u += " " + toks[j]; j += 1
            return u, j
        return t, j
    while i < len(toks):
        t = toks[i]
        if t == "بن":
            if units and units[-1] != "بن":
                units.append("بن")
            i += 1; continue
        after_bin = bool(units) and units[-1] == "بن"
        if t in KUN and not after_bin and i + 1 < len(toks):
            u, i = take(i)
            kunyas.append(re.sub(r"^(ابي|ابا) ", "ابو ", u)); continue
        if t.startswith("ال") and t not in NISBA_STOP and not after_bin and (units or kunyas):
            nisbas.append(t); i += 1; continue
        if not units or after_bin:
            u, i = take(i)
            units.append(u); continue
        i += 1          # كلمة وصفية أو ضبط («بالنون والزاي») تُترك
    if units and units[-1] == "بن":
        units.pop()
    parts = [u for u in units if u != "بن"]
    ism = parts[0] if parts else ""
    father = parts[1] if len(parts) > 1 else ""
    return {"ism": ism, "father": father, "nasab": " بن ".join(parts[:4]), "kunyas": kunyas[:3], "nisbas": nisbas[:4],
            "full": h[:200]}


def aliases(p):
    """كل الصور التي قد يرد بها الراوي في الأسانيد"""
    forms = {}
    def add(f, kind):
        f = re.sub(r"\s+", " ", f).strip()
        if len(f) >= 3 and f not in forms:
            forms[f] = kind
    ism, father, nasab = p["ism"], p["father"], p["nasab"]
    if nasab:
        add(nasab, "نسب")
    if ism and father:
        add(f"{ism} بن {father}", "اسم وأب")
    if ism:
        add(ism, "اسم")
    for n in p["nisbas"]:
        if ism:
            add(f"{ism} {n}", "اسم ونسبة")
        if ism and father:
            add(f"{ism} بن {father} {n}", "اسم وأب ونسبة")
    for k in p["kunyas"]:
        add(k, "كنية")
        rest = k.split(" ", 1)[1]
        add("ابي " + rest, "كنية"); add("ابا " + rest, "كنية")
        for n in p["nisbas"]:
            add(f"{k} {n}", "كنية ونسبة")
        if ism:
            add(f"{k} {ism}", "كنية واسم")
    for n in p["nisbas"]:
        add(n, "نسبة")          # «الثوري»، «التيمي» وحدها (ضعيفة الدلالة)
    return forms


# ------------------------------------------------------------------ التقريب
TQ_HEAD = re.compile(r"^### \|\s*([0-9٠-٩]+)\s*-")
TABAQA = re.compile(r"من (?:كبار |صغار |اوساط )?(?:ال)?(الاولي|الثانيه عشره|الحاديه عشره|الثانيه|الثالثه|الرابعه|الخامسه|السادسه|السابعه|الثامنه|التاسعه|العاشره)")
GRADE = re.compile(
    r"(?<!\S)(صحابي(?: صغير)?|له صحبه|ثقه[^،]{0,40}?|صدوق[^،]{0,40}?|مقبول|مستور|مجهول الحال|مجهول|لين الحديث|لين|ضعيف[^،]{0,25}?|متروك[^،]{0,20}?|متهم[^،]{0,20}?|كذاب|وضاع|امام[^،]{0,30}?|حافظ[^،]{0,30}?|لا باس به)(?=\s+(?:من\s|مات|اختلط|رمي|وكان|يدلس|يرسل|عابد|فقيه|فاضل|ربما|له|$))")


def taqrib_entries(path):
    txt = open(path, encoding="utf-8").read().split("#META#Header#End#", 1)[-1]
    txt = txt.replace("\n~~", " ")
    out = []
    no = None
    for ln in txt.split("\n"):
        m = TQ_HEAD.match(ln)
        if m:
            no = int(m.group(1).translate(DIG)); continue
        if ln.startswith("# ") and no is not None:
            t = clean(ln[2:])
            if t.startswith("[]"):
                continue
            n = norm(t)
            n = re.sub(r"(?<=\S) ابن (?=\S)", " بن ", n)
            g = GRADE.search(n)
            tb = TABAQA.search(n)
            d = re.search(r"مات (?:سنه|قبل|بعد|في)[^،]*?(?=\s(?:وله|وقيل|و?قد|[خمدتسقع4]{1,3}(?:\s|$))|$)", n)
            codes = re.search(r"((?:\s(?:خ|م|د|ت|س|ق|ع|4|بخ|خت|مد|فق|كن|عس|سي|قد|تم|ل|ي|كد|عخ|مق|خد|ر|ص|فد|جز|سي))+)\s*$", n)
            out.append({"no": no, "text": t, "norm": n, "grade": g.group(1).strip() if g else None,
                        "tabaqa": tb.group(1) if tb else ("صحابي" if g and "صحاب" in g.group(1) else None),
                        "death": d.group(0) if d else None, "codes": codes.group(1).strip() if codes else None,
                        "name": parse_name(n[: g.start()] if g else n[:80])})
            no = None
    return out


def key(p):
    return (p["ism"], p["father"])


def align_taqrib(tk_main, tq):
    """يربط كل ترجمة في التهذيب بمقابلها في التقريب: الاسم والأب، ثم أقرب موضع نسبي"""
    idx = collections.defaultdict(list)
    for i, e in enumerate(tq):
        idx[key(e["name"])].append(i)
    n1, n2 = len(tk_main), len(tq)
    links = {}
    for j, e in enumerate(tk_main):
        cands = idx.get(key(e["name"]), [])
        if not cands:
            continue
        pos = j / n1 * n2
        def score(i):
            a = set(e["name"]["full"].split()); b = set(tq[i]["name"]["full"].split())
            return len(a & b) - abs(i - pos) / 400
        best = max(cands, key=score)
        if abs(best - pos) < 900:
            links[j] = best
    return links


def build(dsn, tk_path, tq_path):
    tk = tk_entries(tk_path)
    main = [e for e in tk if e["kind"] == "main"]
    xref = [e for e in tk if e["kind"] == "xref"]
    for e in tk:
        e["name"] = parse_name(e["head"])
    tq = taqrib_entries(tq_path)
    al = align_taqrib(main, tq)
    print(f"تهذيب الكمال: {len(main)} ترجمة و{len(xref)} إحالة؛ التقريب: {len(tq)}؛ رُبط {len(al)}")

    with psycopg.connect(dsn) as con:
        cur = con.cursor()
        cur.execute(open(__file__.replace("rijal.py", "../db/006_rijal.sql")).read())
        cur.execute("truncate takhrij.rijal_narrators restart identity cascade")
        ids = []
        for j, e in enumerate(main):
            t = tq[al[j]] if j in al else None
            sh, tl, notes = [], [], []
            for b in e["body"]:
                bc = clean(b)
                if bc.startswith("روى عن:") or bc.startswith("روى عن :"):
                    sh += split_names(bc.split(":", 1)[1])
                elif bc.startswith("روى عنه:") or bc.startswith("روى عنه :"):
                    tl += split_names(bc.split(":", 1)[1])
                elif re.match(r"^(?:و)?(?:قال|ذكره|سئل|سالت|كان)", norm(bc)):
                    notes.append(bc)
            p = e["name"]
            cur.execute("""insert into takhrij.rijal_narrators
                (tk_no, codes, heading, ism, father, nasab, kunyas, nisbas, taqrib_no, taqrib_text, grade, tabaqa, death)
                values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) returning id""",
                (e["no"], e["codes"], clean(e["head"])[:400], p["ism"], p["father"], p["nasab"], p["kunyas"], p["nisbas"],
                 t["no"] if t else None, t["text"] if t else None, t["grade"] if t else None,
                 t["tabaqa"] if t else None, t["death"] if t else None))
            nid = cur.fetchone()[0]
            ids.append(nid)
            cur.executemany("insert into takhrij.rijal_aliases(narrator_id, form, kind) values (%s,%s,%s) on conflict do nothing",
                            [(nid, f, k) for f, k in aliases(p).items()])
            cur.executemany("insert into takhrij.rijal_links(narrator_id, role, name_norm, seq) values (%s,%s,%s,%s)",
                            [(nid, "شيخ", s, i) for i, s in enumerate(sh)] + [(nid, "تلميذ", s, i) for i, s in enumerate(tl)])
            cur.executemany("insert into takhrij.rijal_notes(narrator_id, seq, text) values (%s,%s,%s)",
                            [(nid, i, s) for i, s in enumerate(notes[:40])])
        con.commit()
        # الإحالات: «أبو حاجب العنزي، اسمه سوادة بن عاصم» -> صورة أخرى للراوي المحال عليه
        by_nasab = collections.defaultdict(list)
        nis_by_id = {nid: e["name"]["nisbas"] for nid, e in zip(ids, main)}
        for nid, e in zip(ids, main):
            by_nasab[e["name"]["nasab"]].append(nid)
            by_nasab[f'{e["name"]["ism"]} بن {e["name"]["father"]}'].append(nid)
        nx = 0
        for e in xref:
            h = norm(strip_codes(clean(e["head"])))
            m = re.search(r"(?<!\S)(?:اسمه|هو|هي|اسمها)\s*:?\s*(.+)$", h)
            if not m:
                continue
            src, target = h[: m.start()].strip(" ،"), parse_name(m.group(1))
            cands = list(dict.fromkeys(by_nasab.get(target["nasab"]) or by_nasab.get(f'{target["ism"]} بن {target["father"]}') or []))
            if len(cands) > 1:
                ts = set(target["nisbas"]) | set(parse_name(src)["nisbas"])
                scored = sorted(cands, key=lambda c: -len(ts & set(nis_by_id[c])))
                if ts & set(nis_by_id[scored[0]]) and (len(scored) == 1 or len(ts & set(nis_by_id[scored[0]])) > len(ts & set(nis_by_id[scored[1]]))):
                    cands = scored[:1]
            if not cands:
                sk = parse_name(src)["kunyas"]
                cands = [nid for nid, e in zip(ids, main) if e["name"]["ism"] == target["ism"] and set(sk) & set(e["name"]["kunyas"])]
            if len(cands) == 1:
                sp = parse_name(src)
                forms = aliases(sp) if (sp["kunyas"] or sp["ism"]) else {}
                forms[src] = "إحالة"
                cur.executemany("insert into takhrij.rijal_aliases(narrator_id, form, kind) values (%s,%s,%s) on conflict do nothing",
                                [(cands[0], f, "إحالة: " + k if k != "إحالة" else k) for f, k in forms.items() if len(f) >= 5])
                nx += 1
        con.commit()
        # ربط أسماء الشيوخ والتلاميذ بتراجمها (حين يكون الاسم فريدًا)
        cur.execute("""update takhrij.rijal_links l set linked_id = a.narrator_id
            from (select form, min(narrator_id) narrator_id from takhrij.rijal_aliases group by form having count(distinct narrator_id) = 1) a
            where a.form = l.name_norm""")
        con.commit()
        print("إحالات رُبطت:", nx)
        for q in ["select count(*) from takhrij.rijal_narrators", "select count(*) from takhrij.rijal_aliases",
                  "select count(*), count(linked_id) from takhrij.rijal_links", "select count(*) from takhrij.rijal_notes",
                  "select count(*) from takhrij.rijal_narrators where grade is not null"]:
            print(q.split("from")[1].strip(), cur.execute(q).fetchone())


if __name__ == "__main__":
    build(*sys.argv[1:4])
