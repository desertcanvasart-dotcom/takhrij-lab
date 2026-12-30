import { NextResponse } from "next/server";
import { getRawi } from "@/lib/search";
import { briefOf } from "@/lib/rijal";

// بطاقة الراوي للوحة الجانبية
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getRawi(Number(id));
  if (!d) return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  const { r, links, forms } = d;
  const b = await briefOf(r.id).catch(() => null);
  return NextResponse.json({
    id: r.id, heading: r.heading, grade: r.grade, tabaqa: r.tabaqa, codes: r.codes, death: b?.death ?? null,
    taqrib: r.taqrib_text, tk_no: r.tk_no, taqrib_no: r.taqrib_no,
    forms: [...new Set(forms.map((f) => f.form as string))].slice(0, 12),
    shuyukh: links.filter((l) => l.role === "شيخ").length, talamidh: links.filter((l) => l.role === "تلميذ").length,
  });
}
