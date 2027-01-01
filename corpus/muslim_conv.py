"""تحويل صحيح مسلم (نسخة ShamAY0033938) إلى صيغة رؤوس OpenITI التي يقرؤها المحمّل.
رقم الحديث: الرقم العام لمحمد فؤاد عبد الباقي (في «[الفرعي-العام]»)، وما تكرر بلا رقم يأخذ رقم الحديث قبله كما عند عبد الباقي.
أحاديث المقدمة بلا رقم عبد الباقي تأخذ ترقيم المقدمة. تُحذف فقرات الحواشي «# _حاشية» ومقدمة المحقق قبل المجلد الأول."""
import re, sys
src, dst = sys.argv[1], sys.argv[2]
lines = open(src, encoding="utf-8").read().split("\n")
out, in_note, started, last = [], False, False, None
head = re.compile(r"^# ([0-9٠-٩]+)- ?(?:\[(?:([0-9٠-٩]+)-([0-9٠-٩]+|\.\.\.)|\.\.\.)\] ?)?(.*)$")
for ln in lines:
    if not started:
        out.append(ln)
        if "المجلد الأول" in ln:
            started = True
        elif ln.startswith("#META#Header#End#"):
            pass
        continue
    if ln.startswith("# _"):
        in_note = True
        continue
    if in_note:
        if ln.startswith("~~"):
            continue
        in_note = False
    m = head.match(ln)
    if m:
        if m.group(3) and m.group(3) != '...':
            last = m.group(3)
        no = last or m.group(1)
        out.append(f"### | {no} - ")
        out.append("# " + m.group(4))
    else:
        out.append(ln)
# ما قبل المجلد الأول (بطاقة الكتاب وملاحظات المحقق) لا يُعدّ أحاديث: نزيل رؤوسه
text = "\n".join(out)
hdr, sep, rest = text.partition("المجلد الأول")
hdr = re.sub(r"^# [0-9٠-٩]+- ", "# ", hdr, flags=re.M)
open(dst, "w", encoding="utf-8").write(hdr + sep + rest)
print(rest.count("\n### | "), "رأسًا")
