export const headings = {
  scope: "موضوع الدراسة ومنهج الجمع",
  routes: "جمع الطرق وتخريجها",
  narrators: "دراسة الرواة",
  connection: "الاتصال والانقطاع",
  texts: "المتون واختلاف الألفاظ",
  support: "المتابعات والشواهد",
  solitary: "التفرد والغرابة",
  critics: "أقوال النقاد ومناقشتها",
  defects: "العلل والقرائن والترجيح",
  judgments: "الأحكام المسجّلة",
  notebook: "مختارات دفتر الباحث",
  conclusion: "النتيجة النهائية وتعليل الباحث",
  index: "فهرس الرواة والطرق",
};
export type Part = keyof typeof headings;
export const order = Object.keys(headings) as Part[];
export type Block = { label: string; body: string; refs: string[] };
export type StudyReport = {
  id: number;
  title: string;
  clusters: { id: number; label: string }[];
  sections: Record<Part, Block[]>;
  routes: number;
  anchor?: number;
  choices: { id: number; label: string }[];
};
export type Edit = {
  title?: string;
  text?: string;
  source?: string;
  hidden?: boolean;
  compact?: boolean;
};
export type Draft = {
  author: string;
  title: string;
  parts: Partial<Record<Part, Edit>>;
};
export const emptyDraft = (): Draft => ({ author: "", title: "", parts: {} });
export function readDraft(raw: string, id: number) {
  const data = JSON.parse(raw);
  const draft: Draft = data.draft;
  if (
    data.id !== id ||
    !draft?.parts ||
    typeof draft.author !== "string" ||
    typeof draft.title !== "string"
  )
    throw Error("Invalid report");
  for (const k of order) {
    const e = draft.parts[k];
    if (
      e &&
      (["title", "text", "source"] as const).some(
        (x) => e[x] != null && typeof e[x] !== "string",
      )
    )
      throw Error("Invalid section");
    if (
      e &&
      (["hidden", "compact"] as const).some(
        (x) => e[x] != null && typeof e[x] !== "boolean",
      )
    )
      throw Error("Invalid option");
  }
  return draft;
}
export function compose(report: StudyReport, draft: Draft, notes: Block[]) {
  const references: string[] = [];
  const numbers = new Map<string, number>();
  const sections = order.flatMap((id) => {
    const edit = draft.parts[id];
    if (edit?.hidden || (id === "index" && draft.parts.routes?.hidden))
      return [];
    const blocks = edit?.compact
      ? []
      : [...(id === "notebook" ? notes : report.sections[id])];
    if (edit?.text?.trim())
      blocks.push({
        label: id === "conclusion" ? "حكم الباحث" : "تعليق الباحث",
        body: edit.text.trim(),
        refs: edit.source?.split("\n") ?? [],
      });
    if (!blocks.length) return [];
    return [
      {
        id,
        title: edit?.title?.trim() || headings[id],
        blocks: blocks.map((b) => {
          const citations = [
            ...new Set(b.refs.map((s) => s.trim()).filter(Boolean)),
          ].map((s) => {
            if (!numbers.has(s)) {
              references.push(s);
              numbers.set(s, references.length);
            }
            return numbers.get(s)!;
          });
          return {
            label: b.label,
            body: b.body,
            citations: citations.map((n) => "[" + n + "]").join(" "),
          };
        }),
      },
    ];
  });
  return {
    title: draft.title.trim() || report.title,
    author: draft.author.trim(),
    sections,
    references,
  };
}
export type Publication = ReturnType<typeof compose>;
