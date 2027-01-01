export type Space = {
  id: string;
  label: string;
  hint: string;
  tools: [string, string][];
  links: [string, string][];
};
export const spaces: Space[] = [
  {
    id: "overview",
    label: "نظرة عامة",
    hint: "اختر حديثًا وافتح أحد مداراته لبدء الدراسة.",
    tools: [
      ["overview", "ملخص المدار"],
      ["investigation", "لوحة التحقيق"],
    ],
    links: [
      ["/", "جميع الأحاديث"],
      ["/library", "المكتبة"],
      ["/settings", "المسائل الخلافية"],
    ],
  },
  {
    id: "chains",
    label: "الأسانيد والطرق",
    hint: "تتبّع انتقال الرواية وقارن سلاسل الرواة ونصوص المصادر.",
    tools: [
      ["tree", "شجرة الطرق"],
      ["matrix", "مصفوفة الأسانيد"],
      ["routes", "الطرق ونصوصها"],
      ["atlas", "خريطة الانتقال"],
      ["wujuh", "الرواة عن المدار"],
      ["sub", "الاختلاف دون المدار"],
    ],
    links: [["/search", "البحث عن الطرق"]],
  },
  {
    id: "people",
    label: "الرواة والنقاد",
    hint: "حرّر هوية الراوي وصلته بشيخه واستعرض أقوال النقاد.",
    tools: [
      ["ittisal", "الاتصال والتعيين"],
      ["connections", "تحقيق الرواة والاتصال"],
      ["alerts", "الاختلاط والتدليس"],
      ["critics", "أقوال الأئمة"],
      ["opinions", "الجرح والتعديل"],
      ["methods", "مناهج النقاد"],
    ],
    links: [
      ["/rawi", "دليل الرواة"],
      ["/critics", "موسوعة النقاد"],
    ],
  },
  {
    id: "texts",
    label: "المتون والعلل",
    hint: "وازن بين الألفاظ، وافحص وجوه الاختلاف والتفرّد والشواهد.",
    tools: [
      ["matn", "تحليل المتون"],
      ["compare", "أوجه الروايات"],
      ["variants", "مواضع الاختلاف"],
      ["solitary", "التفرد والغرابة"],
      ["support", "المتابعات والشواهد"],
      ["issues", "مشكلات الطبعات"],
    ],
    links: [["/library", "مكتبة المصادر"]],
  },
  {
    id: "review",
    label: "التحقيق والترجيح",
    hint: "قارن الأدلة واختبر متانة الحكم وراجع أثر تغيّر المصادر.",
    tools: [
      ["investigate-pair", "ميزان الترجيح"],
      ["qarain", "قرائن الترجيح"],
      ["audit", "التدقيق العلمي"],
      ["simulation", "اختبار المتانة"],
      ["impact", "أثر الأدلة"],
      ["policy", "منهج التحقيق"],
    ],
    links: [
      ["/settings", "المسائل الخلافية"],
      ["audit", "تدقيق الحديث"],
    ],
  },
  {
    id: "help",
    label: "المساعد البحثي",
    hint: "اطرح سؤالًا موثّقًا أو تتبّع الأنماط المتكررة عبر الأبحاث.",
    tools: [["assistant", "المساعد داخل المدار"]],
    links: [
      ["/assistant", "المساعد البحثي"],
      ["/patterns", "الأنماط الحديثية"],
    ],
  },
  {
    id: "book",
    label: "دفتر الباحث والتقارير",
    hint: "دوّن الملاحظات وراجع القرارات وأعدّ تقرير التخريج.",
    tools: [
      ["ilal-notes", "الدفتر والمزامنة"],
      ["decisions", "سجل القرارات"],
    ],
    links: [["report", "التقرير العلمي"]],
  },
];
export function destination(link: string, hadith?: number) {
  if (!link.startsWith("/"))
    return hadith ? "/hadith/" + hadith + "/" + link : "";
  return hadith && ["/assistant", "/patterns", "/critics"].includes(link)
    ? link + "?hadith=" + hadith
    : link;
}
export function resolveTool(anchor: string, route = false) {
  if (route) return "routes";
  if (anchor === "balance") return "investigate-pair";
  if (anchor === "ilal") return "investigation";
  if (/^proof-\d+$/.test(anchor)) return "assistant";
  if (anchor.startsWith("at-")) return "atlas";
  return spaces.some((s) => s.tools.some(([id]) => id === anchor))
    ? anchor
    : "overview";
}
export function toolSpace(tool: string) {
  return spaces.find((s) => s.tools.some(([id]) => id === tool)) || spaces[0];
}
