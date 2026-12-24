"""تطبيع النص العربي وتقطيع الأسانيد."""
import re

TASHKEEL = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")
INVIS = re.compile(r"[\u200b-\u200f\u202a-\u202e\ufeff]")

def norm(s: str) -> str:
    s = INVIS.sub("", s)
    s = TASHKEEL.sub("", s)
    s = re.sub(r"\s+", " ", s)
    s = re.sub("[أإآٱ]", "ا", s)
    s = s.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    s = re.sub(r"صلي الله عليه (و ?علي اله )?(و ?)?سلم|ﷺ", " ﷺ ", s)
    s = re.sub(r"[^\u0621-\u064A0-9٠-٩ﷺ\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()

# صيغ الأداء بعد التطبيع، من الأطول إلى الأقصر
ADA = ["حدثنا", "حدثني", "اخبرنا", "اخبرني", "انبانا", "انباني", "ثنا", "نا", "انا", "سمعت", "سمع",
       "عن", "ان", "قال", "قالا", "قالوا", "يقول", "حدثه", "اخبره"]
ADA_RE = re.compile(r"(?<!\S)(و?(?:" + "|".join(sorted(ADA, key=len, reverse=True)) + r"))(?!\S)")
TAHWIL = {"واخبرنا", "وحدثنا", "وحدثني", "واخبرني", "وانبانا"}
TRAIL_VERB = re.compile(r"\s+(?:يحدث|يقول|يذكر|يخبر|قال|حدثه)$")

# بدايات المتن المعتادة
MATN_START = re.compile(
    r"(?<!\S)(?:ان|عن|قال|سمعت|رايت)?\s*(?:النبي|رسول الله)(?!\S)|(?<!\S)نهي(?!\S)|(?<!\S)امر(?!\S)")

STOP_MENTION = {"", "ح", "قال", "ان", "عن", "يعني", "وهو", "هو", "رجل", "قالا", "جميعا", "كلاهما"}

def chain_and_matn(seg_norm: str, isnad_hint: str | None = None):
    """يفصل الإسناد عن المتن تقريبيًا، ويقطع الإسناد إلى أسماء بصيغها.
    الناتج: [(الصيغة، الاسم)], المتن"""
    m = None if isnad_hint else MATN_START.search(seg_norm)
    if isnad_hint:
        isnad, matn = isnad_hint, seg_norm[len(isnad_hint):].strip()
        # «عن النبي ﷺ قال» في آخر الإسناد
        mm = re.search(r"(?:عن|ان|سمعت|قال)\s+(?:النبي|رسول الله)\s*ﷺ?.*$", isnad)
        if mm:
            isnad = isnad[: mm.start()]
            m = mm
    else:
        isnad, matn = (seg_norm[: m.start()], seg_norm[m.start():]) if m else (seg_norm, "")
    parts = ADA_RE.split(isnad)
    out, phrase = [], None
    # parts = [قبل, صيغة, نص, صيغة, نص, ...]
    for i, p in enumerate(parts):
        if i % 2 == 1:
            phrase = p
            # «وأخبرنا» في وسط الإسناد: تحويل إلى إسناد آخر
            if p in TAHWIL and out:
                out.append(("ح", "ح"))
                phrase = p[1:]
            continue
        name = p.strip()
        name = re.sub(r"(?<!\S)يعني(?!\S)", " ", name).strip()
        name = TRAIL_VERB.sub("", name).strip()
        name = re.sub(r"^كما\s*", "", name)
        if not name or name in STOP_MENTION or len(name) < 2:
            continue
        if name == "ح":
            out.append(("ح", "ح")); continue
        # شيخان معًا: «محمد بن بشار ومحمود بن غيلان»
        joint = re.split(r"\s+و(?=\S+\s+بن\s)", name)
        if len(joint) > 1 and all(" بن " in " " + j + " " for j in joint):
            name = " / ".join(joint)
        out.append((phrase, name))
    # إن كان المتن يبدأ بالنبي ﷺ فأضفه طرفًا أعلى
    if m and re.search(r"النبي|رسول الله", m.group(0)):
        out.append(("—", "ﷺ"))
    return out, matn

# بدء إسناد جديد داخل الرقم الواحد
# يُطبَّق على النص الخام (قبل التطبيع) لأن علامات الترقيم تدل على نهاية المتن
NEW_CHAIN = re.compile(r"(?:(?<=[.»\"”؟])|(?<=\sح))\s*(?=و?(?:أخبرنا|حدثنا|حدثني|أخبرني|أنبأنا|وحدثنا)[\s،:])")


TAIL_PROPHET = re.compile(r"(?:عن|ان|سمعت|قال)\s+(?:النبي|رسول الله)(?!\S)\s*ﷺ?.*$")
MATN_HEAD = re.compile(r"^(?:ان|عن|قال|سمعت|رايت)?\s*(?:النبي|رسول الله)(?!\S)")


def chain_of(isnad, matn):
    """الإسناد المخزَّن والمتن -> الرواة بصيغهم. مطابق لـ lib/chain.ts (يُحسب ولا يُخزَّن)."""
    isn = isnad or ""
    prophet = False
    t = TAIL_PROPHET.search(isn)
    if t and matn is not None:
        isn = isn[: t.start()]; prophet = True
    elif matn and MATN_HEAD.search(matn):
        prophet = True
    out, _ = chain_and_matn(isn, isn)          # التقطيع وحده (المتن فارغ)
    out = [x for x in out if x[1] != "ﷺ"]
    if prophet:
        out.append(("—", "ﷺ"))
    return [{"phrase": p, "name": n} for p, n in out]
