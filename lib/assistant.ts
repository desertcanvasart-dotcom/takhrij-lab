// Extractive Arabic retrieval. Only database-backed records can become citations.
export const topics = {
  auto: "تحديد تلقائي",
  routes: "الطرق والأسانيد",
  texts: "ألفاظ المتن",
  hearing: "السماع والاتصال",
  critics: "أقوال النقاد",
  clues: "العلل وقرائن الترجيح",
  rulings: "أحكام الباحثين",
  gaps: "نواقص التوثيق",
  solitary: "التفرد والغرابة",
  support: "المتابعات والشواهد",
};
export type Topic = keyof typeof topics;
export type Fact = {
  key: string;
  topic: Exclude<Topic, "auto">;
  title: string;
  body: string;
  source: string;
  href: string;
  codes: string[];
  context: string;
  author?: string;
  view?: string;
  limited?: boolean;
};
export type Result = {
  topic: Topic;
  matched: number;
  statements: { text: string; refs: number[] }[];
  sources: Fact[];
  limits: string[];
};
export const normalize = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(
      /[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u200b-\u200f]/g,
      "",
    )
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const form = (w: string) => {
  const v = w
    .replace(/^و(?=ال|ابن|ابي|ابو|احمد|علي|عاصم|r\d)/, "")
    .replace(/^ال(?=.{3})/, "");
  return ["ابي", "ابا"].includes(v) ? "ابو" : v;
};
const tokens = (text: string) =>
  normalize(text).split(" ").map(form).filter(Boolean);
const ignore = new Set(
  tokens(
    "ما ماذا هل من في عن إلى على بين ما هي هو كان هذا هذه بذلك ذلك التي الذي ما هو وضح اشرح اعرض اذكر ابحث لي لدي عند نجد كيف لماذا وما وماذا قارن مقارنه فرق فروق ثبت ثبوت يوجد توجد قال يقول قول أقوال رأي رأيه كلام موضوع سجل مسجل مسجلة مسجله نتائج بحسب عدد كم كل جميع أهم جرح تعديل انقطاع مرفوعه موقوفه صحه صحيح ضعيف درجة حكم احكام احكم باحث باحثين حديث روايه روايات طرق طريق أسانيد إسناد سند رواة راو راوي بن ابن أو و ثم أدلة دليل قرائن قرينة ترجيح رجح راجح أرجح خلاف اختلاف اختلف علل علة خفية رفع وقف مرفوع موقوف الرفع والوقف المرفوع والموقوف النقاد ناقد أئمة سماع سمع يسمع اتصال متصل لقاء منه متن نص نصوص لفظ لفظة ألفاظ ألفاظه شواهد شاهد متابعات متابعة تفرد انفرد غرابة غريب فجوات نواقص ينقص ناقص توثيق مصادر مصدر غير موثقة مراجعة مدى بسند ورد وردت أين دار مدار الدراسة المتاحة المتاح المسألة تحتاج يحتاج إلى لم بها له فيها وهل اذكرها وماهي فيه حول فقط أعطني تلخيص لخص",
  ),
);
export function plan(question: string, mode: Topic = "auto") {
  const q = normalize(question);
  const codes = [...new Set(q.match(/\br\d+[a-z]*\b/g) ?? [])];
  const topic: Topic =
    mode !== "auto"
      ? mode
      : /نواقص|فجوات|ينقص|لم يوثق|غير موثق|بلا نص|تنقص|مفقود/.test(q)
        ? "gaps"
        : /تفرد|انفرد|غراب|غريب/.test(q)
          ? "solitary"
          : /متابع|شواهد|شاهد/.test(q)
            ? "support"
            : /سماع|سمع|لقاء|اتصال|انقطاع/.test(q)
              ? "hearing"
              : /نقاد|ناقد|اقوال|قول |قال |جرح|تعديل/.test(q)
                ? "critics"
                : /طرق|طريق/.test(q) && /مرفوع|موقوف/.test(q)
                  ? "routes"
                  : /قرائن|قرينه|ترجيح|رجح|ادله|دليل|علل|عله|الوقف|الرفع/.test(
                        q,
                      )
                    ? "clues"
                    : /حكم الحديث|ما حكم|احكام|صحه|صحيح|ضعيف|^حكم /.test(q)
                      ? "rulings"
                      : /متن|لفظ|الفاظ|النص|نصوص/.test(q)
                        ? "texts"
                        : /طريق|طرق|سند|اسانيد|اسناد/.test(q) || codes.length
                          ? "routes"
                          : "auto";
  const terms = [
    ...new Set(
      tokens(q).filter(
        (w) => !ignore.has(w) && !/^r\d+[a-z]*$/.test(w) && w.length > 1,
      ),
    ),
  ];
  return { q, codes, topic, terms };
}
function empty(topic: Topic, why: string): Result {
  return {
    topic,
    matched: 0,
    statements: [],
    sources: [],
    limits: [
      why,
      "غياب النتيجة في السجلات المفحوصة لا يثبت غياب الدليل في المصادر.",
    ],
  };
}
const excerpt = (s: string) => (s.length > 210 ? s.slice(0, 207) + "…" : s);
export function answer(question: string, mode: Topic, records: Fact[]): Result {
  const { q, topic, codes, terms } = plan(question, mode);
  if (!q || (topic === "auto" && !terms.length))
    return empty(topic, "حدّد اسم الراوي أو الناقد أو لفظًا من الحديث.");
  const unknown = codes.filter(
    (code) => !records.some((x) => x.codes.includes(code)),
  );
  if (unknown.length)
    return empty(
      topic,
      "لم أجد الطريق " + unknown.join("، ") + " في النطاق المحدد.",
    );
  const hasRaise = /رفع|مرفوع/.test(q),
    hasStop = /وقف|موقوف/.test(q);
  const sides = hasRaise || hasStop;
  const docs = records.filter(
    (x) =>
      (topic === "auto" || x.topic === topic) &&
      (codes.length === 0 || codes.some((c) => x.codes.includes(c))) &&
      (topic !== "routes" ||
        hasRaise === hasStop ||
        x.view === (hasRaise ? "مرفوع" : "موقوف")),
  );
  if (!docs.length)
    return empty(
      topic,
      "لا تتوفر سجلات مطابقة لهذا النوع من الأسئلة في النطاق المحدد.",
    );
  // BM25 over corpus-local terms, with additional weight for named entities and subjects.
  const stats = docs.map((f) => {
    const subject = tokens(f.title + " " + (f.author ?? ""));
    const words = [...subject, ...tokens(f.body + " " + f.context)];
    const tf = new Map<string, number>();
    for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
    return { f, tf, subject, words };
  });
  const avg = stats.reduce((n, s) => n + s.words.length, 0) / stats.length || 1;
  const weights = terms.map((t) =>
    Math.log(
      1 +
        (stats.length + 0.5) / (stats.filter((s) => s.tf.has(t)).length + 0.5),
    ),
  );
  const authors = [
    ...new Set(
      docs
        .map((x) => x.author)
        .filter(
          (v): v is string =>
            !!v &&
            (" " + tokens(q).join(" ") + " ").includes(
              " " + tokens(v).join(" ") + " ",
            ),
        ),
    ),
  ];
  // Evidence for A hearing B cannot answer a question about B hearing A.
  const hearing =
    topic === "hearing" && q.match(/(?:سماع|سمع|يسمع) (.+?) (?:من|عن) (.+)$/);
  const ranked = stats
    .flatMap(({ f, tf, subject, words }) => {
      if (hearing) {
        const [student, teacher] = f.title.split(" عن ");
        const matches = (name: string, part: string) =>
          tokens(part)
            .filter((t) => !ignore.has(t))
            .every((t) => tokens(name).includes(t));
        if (
          !teacher ||
          !matches(student, hearing[1]) ||
          !matches(teacher, hearing[2])
        )
          return [];
      }
      if (authors.length && !authors.includes(f.author ?? "")) return [];
      const required = terms.filter(
        (t) => !authors.some((a) => tokens(a).includes(t)),
      );
      if (required.some((t) => !tf.has(t))) return [];
      if (
        topic === "critics" &&
        required.length &&
        !required.some((t) => subject.includes(t) || tokens(f.body).includes(t))
      )
        return [];
      let score = 0;
      terms.forEach((t, i) => {
        const n = tf.get(t) ?? 0;
        score +=
          (weights[i] * n * 2.2) /
            (n + 1.2 * (0.25 + (0.75 * words.length) / avg)) +
          (subject.includes(t) ? 2 : 0);
      });
      return [{ f, score }];
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.f);
  if (!ranked.length)
    return empty(
      topic,
      "لم أجد دليلًا يجمع شروط السؤال. جرّب الاسم كما ورد في السجل أو حدّد نوع الدليل.",
    );
  const selected: Fact[] = [];
  function take(f?: Fact) {
    if (f && !selected.some((x) => x.key === f.key) && selected.length < 10)
      selected.push(f);
  }
  if (topic === "clues" && sides) {
    if (hasRaise) take(ranked.find((x) => x.view?.includes("الرفع")));
    if (hasStop) take(ranked.find((x) => x.view?.includes("الوقف")));
  }
  for (const code of codes) take(ranked.find((x) => x.codes.includes(code)));
  for (const a of authors) take(ranked.find((x) => x.author === a));
  if (topic === "critics" || topic === "clues" || topic === "routes")
    for (const x of ranked) {
      if (selected.length >= 5) break;
      if (!selected.some((y) => (y.author || y.view) === (x.author || x.view)))
        take(x);
    }
  ranked.forEach(take);
  const limits: string[] = [];
  const statements: Result["statements"] = [];
  selected.forEach((f, i) => {
    const label = f.topic === "critics" ? f.author : f.view;
    statements.push({
      text: [label, f.title, excerpt(f.body)].filter(Boolean).join(" — "),
      refs: [i + 1],
    });
  });
  if (
    topic === "rulings" &&
    !codes.length &&
    !ranked.some((x) => x.title.startsWith("حديث"))
  )
    limits.push(
      "لم يظهر حكم مستقل على الحديث كله في هذا النطاق. النتائج تخص مواضع أضيق.",
    );
  if (
    topic === "clues" &&
    ((hasRaise && !ranked.some((x) => x.view?.includes("الرفع"))) ||
      (hasStop && !ranked.some((x) => x.view?.includes("الوقف"))))
  )
    limits.push("لم أجد قرائن مصنّفة لكل وجه مطلوب. راجع اتجاه كل قرينة.");
  if (codes.some((c) => !ranked.some((x) => x.codes.includes(c))))
    limits.push("لا تتوفر أدلة مطابقة لكل الطرق المطلوبة، فلا تكتمل المقارنة.");
  if (topic === "clues")
    limits.push(
      "اتجاه القرينة بحسب تصنيف السجل. لا يُحسم الترجيح بعدد القرائن.",
    );
  if (topic === "critics")
    limits.push(
      "قد تختلف جهة الحكم أو قيود الشيخ. راجع نص كل قول وواسطة نقله قبل الجمع بينها.",
    );
  if (topic === "rulings")
    limits.push(
      "هذه أحكام منسوبة إلى أصحابها في السجل. لا يُعمّم حكم طريق على الحديث كله.",
    );
  if (topic === "hearing")
    limits.push(
      "تتعلق كل إفادة بالصلة المذكورة وحدها. لا يكفي ثبوت اللقاء لإثبات سماع هذا النص بعينه.",
    );
  if (topic === "support" || topic === "solitary")
    limits.push(
      "هذه قرائن ضمن الطرق المفهرسة. لا يثبت الاستقلال أو التفرد بمجرد التشابه أو قلة الطرق.",
    );
  if (selected.some((s) => s.limited))
    limits.push(
      "بعض النتائج ناقصة التوثيق أو مستمدة من ملخص. راجع بيانات المصدر قبل الاعتماد.",
    );
  if (ranked.length > selected.length)
    limits.push(
      "تظهر عيّنة من النتائج المطابقة. ضيّق النطاق أو أضف اسمًا لعرض أدلة أخرى.",
    );
  return {
    topic,
    matched: ranked.length,
    statements,
    sources: selected,
    limits,
  };
}
