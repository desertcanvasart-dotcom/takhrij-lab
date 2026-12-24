"""قراءة ملفات OpenITI وتقطيعها إلى أحاديث مرقمة مع الجزء والصفحة."""
import re, json, sys
from arabic import norm, NEW_CHAIN

DIG = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
HEAD = re.compile(r"^### (?:\|+|\$+)\s*([0-9٠-٩]+)\s*-", re.M)
PAGE = re.compile(r"PageV(\d+)P(\d+)")
INLINE_PAGE = re.compile(r"\[ص:\s*(\d+)\]")

def meta(txt):
    m = {}
    for k, v in re.findall(r"#META# \d+\.(\w+)\s*::\s*(.*)", txt):
        m[k] = v.strip()
    # الصيغة الأحدث في بعض نسخ الشاملة
    alt = dict((k, v.strip()) for k, v in re.findall(r"#META# (\w+):\s*(.*)", txt))
    if alt:
        d = alt.get("death_date", "").translate(DIG)
        m.setdefault("BookTITLE", alt.get("long_title") or alt.get("title"))
        m.setdefault("AuthorNAME", alt.get("long_author") or alt.get("author"))
        m.setdefault("AuthorDIED", re.sub(r"\D", "", d))
        m.setdefault("EdEDITOR", alt.get("title", "").split(" - ت ")[-1] if " - ت " in alt.get("title", "") else "")
        m.setdefault("EdPUBLISHER", alt.get("editor"))
        m.setdefault("EdNUMBER", alt.get("print"))
    return {k: (None if v in ("NODATA", "NOTGIVEN", "") else v) for k, v in m.items()}

def clean_raw(s):
    s = re.sub(r"ms\d+|PageV\d+P\d+|~~", " ", s)
    s = re.sub(r"^[#|\s]+", "", s, flags=re.M)
    return re.sub(r"[ \t]+", " ", re.sub(r"\n+", "\n", s)).strip()

def records(path):
    txt = open(path, encoding="utf-8").read()
    m = meta(txt)
    body = txt.split("#META#Header#End#", 1)[-1]
    pages = [(p.start(), int(p.group(1)), int(p.group(2))) for p in PAGE.finditer(body) if int(p.group(2)) > 0]
    heads = list(HEAD.finditer(body))
    pi = 0
    for i, h in enumerate(heads):
        start, end = h.end(), heads[i + 1].start() if i + 1 < len(heads) else len(body)
        chunk = body[start:end]
        # الصفحة: علامة PageV في OpenITI تأتي في آخر الصفحة
        while pi < len(pages) and pages[pi][0] < h.start():
            pi += 1
        vol = page = None
        if pi < len(pages):
            vol, page = pages[pi][1], pages[pi][2]
        inl = list(INLINE_PAGE.finditer(body, max(0, h.start() - 6000), h.start()))
        if inl:
            page = int(inl[-1].group(1))
        raw = clean_raw(re.sub(r"^### \|[^\n]*$", "", chunk, flags=re.M))
        if not raw:
            continue
        raw = INLINE_PAGE.sub(" ", raw)
        n = norm(raw)
        segs = []
        for sg in NEW_CHAIN.split(raw.replace("\n", " ")):
            if not sg or not norm(sg):
                continue
            # بعض نسخ الشاملة تعلّم بداية المتن بـ @MATN@
            if "@MATN@" in sg:
                a, b = sg.split("@MATN@", 1)
                segs.append((norm(a + " " + b), norm(a)))
            else:
                segs.append((norm(sg), None))
        raw = raw.replace("@MATN@", "")
        yield {
            "no": h.group(1).translate(DIG), "vol": vol, "page": page,
            "raw": raw, "norm": n, "segments": segs,
        }, m

if __name__ == "__main__":
    for r, m in records(sys.argv[1]):
        if r["no"] == sys.argv[2]:
            print(json.dumps(r, ensure_ascii=False, indent=1)); break
