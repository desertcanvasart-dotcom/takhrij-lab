import Link from "next/link";
import { redirect } from "next/navigation";
import { getBooks, findByNumber } from "@/lib/search";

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
      <h1 className="text-2xl font-bold">المكتبة</h1>
      <p className="text-sm text-[var(--muted)] mt-1">الكتب المحمّلة من OpenITI. البحث عن الطرق يجري فيها وحدها.</p>
      <table className="tbl card mt-4">
        <thead><tr><th>الكتاب</th><th>المؤلف</th><th>الطبعة</th><th>الأحاديث</th><th>اذهب إلى رقم</th></tr></thead>
        <tbody>
          {books.map((b) => (
            <tr key={b.id as number}>
              <td className="font-semibold">{b.title}</td>
              <td className="text-sm">{b.author}</td>
              <td className="text-sm text-[var(--muted)]">{[b.editor && `تحقيق ${b.editor}`, b.publisher, b.edition_no && `ط${b.edition_no}`].filter(Boolean).join("، ")}</td>
              <td>{(b.records as number).toLocaleString("ar-EG")}</td>
              <td>
                <form action="/library" className="flex gap-2">
                  <input type="hidden" name="book" value={b.id as number} />
                  <input name="no" className="w-20 border border-[var(--line)] rounded px-2" placeholder="373" />
                  <button className="link text-sm">افتح</button>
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
