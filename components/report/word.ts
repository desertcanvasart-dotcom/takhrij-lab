import {
  AlignmentType,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
} from "docx";
import type { Publication } from "@/lib/report";
const teal = "1F5F5B",
  ink = "1D2327",
  muted = "5F6670";
function line(
  text: string,
  style: "title" | "heading" | "label" | "note" | "body" = "body",
  start = false,
) {
  const bold = ["title", "heading", "label"].includes(style);
  const size =
    style === "title"
      ? 42
      : style === "heading"
        ? 34
        : style === "note"
          ? 21
          : 26;
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.RIGHT,
    keepNext: bold,
    pageBreakBefore: start,
    heading:
      style === "title"
        ? HeadingLevel.TITLE
        : style === "heading"
          ? HeadingLevel.HEADING_1
          : undefined,
    spacing: { before: bold ? 140 : 0, after: 95, line: 345 },
    children: text.split(/\r?\n/).map(
      (s, i) =>
        new TextRun({
          text: s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""),
          break: i ? 1 : 0,
          font: "Arial",
          rightToLeft: true,
          language: { value: "ar-EG", bidirectional: "ar-EG" },
          size,
          sizeComplexScript: size,
          bold,
          boldComplexScript: bold,
          color: bold ? teal : style === "note" ? muted : ink,
        }),
    ),
  });
}
export async function exportWord(pub: Publication) {
  const children = [
    line("مختبر التخريج    /    تقرير علمي", "note"),
    line(pub.title, "title"),
  ];
  if (pub.author) children.push(line("إعداد · " + pub.author));
  children.push(line("فهرس الموضوعات", "heading"));
  pub.sections.forEach((s, i) => children.push(line(i + 1 + "   " + s.title)));
  if (pub.references.length) children.push(line("الحواشي والمراجع"));
  pub.sections.forEach((s, i) => {
    children.push(line(i + 1 + "   " + s.title, "heading", i === 0));
    for (const b of s.blocks)
      children.push(
        line(b.label, "label"),
        line([b.body, b.citations].filter(Boolean).join("  ")),
      );
  });
  if (pub.references.length)
    children.push(
      line("الحواشي والمراجع", "heading", true),
      ...pub.references.map((r, i) => line("[" + (i + 1) + "]  " + r, "note")),
    );
  const doc = new Document({
    creator: pub.author || "مختبر التخريج",
    title: pub.title,
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1250, bottom: 1250, right: 1150, left: 1150 },
          },
        },
        headers: {
          default: new Header({ children: [line("مختبر التخريج", "note")] }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    children: [
                      PageNumber.CURRENT,
                      " / ",
                      PageNumber.TOTAL_PAGES,
                    ],
                    color: muted,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
  return Packer.toBlob(doc);
}
