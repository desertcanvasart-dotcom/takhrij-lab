import Link from "next/link";
import { redirect } from "next/navigation";
import { Library as LibIcon, BookMarked, ArrowLeft } from "lucide-react";
import { getBooks, findByNumber } from "@/lib/search";
import { PageTitle } from "../ui";

export const dynamic = "force-dynamic";

export default async function Library({ searchParams }: { searchParams: Promise<{ book?: string; no?: string }> }) {
  const sp = await searchParams;
  let notFoundMsg = "";
  if (sp.book && sp.no) {
    const id = await findByNumber(Number(sp.book), sp.no.trim().replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))));
    if (id) redirect(`/corpus/${id}`);
    notFoundMsg = `لا يوجد الرقم ${sp.no} في هذا الكتاب.`;
  }
  const books = await getBooks();
  return (
    <div>
      <PageTitle icon={LibIcon} tone="warn" title="المكتبة" sub="الكتب المحمّلة من OpenITI. البحث عن الطرق يجري فيها وحدها." />
      <table className="tbl card">
        <thead><tr><th>الكتاب</th><th>المؤلف</th><th>الطبعة</th><th>الأحاديث</th><th>اذهب إلى رقم</th></tr></thead>
        <tbody>
          {books.map((b) => (
            <tr key={b.id as number}>
              <td className="font-semibold"><span className="inline-flex items-center gap-2"><BookMarked size={16} className="text-[var(--warn)]" />{b.title}</span></td>
              <td className="text-sm max-w-xs">{String(b.author ?? "").split("،")[0]}</td>
              <td className="text-sm text-[var(--muted)]">{[b.editor && `تحقيق ${b.editor}`, b.publisher, b.edition_no && `ط${b.edition_no}`].filter(Boolean).join("، ")}</td>
              <td><span className="chip chip-accent">{(b.records as number).toLocaleString("ar-EG")}</span></td>
              <td>
                <form action="/library" className="flex gap-2">
                  <input type="hidden" name="book" value={b.id as number} />
                  <input name="no" className="field w-20 px-2" placeholder="373" />
                  <button className="link text-sm inline-flex items-center gap-1">افتح<ArrowLeft size={13} /></button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {notFoundMsg && <p className="mt-3 text-[var(--warn)]">{notFoundMsg}</p>}
    </div>
  );
}
