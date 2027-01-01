import { BookOpen } from "lucide-react";
import { notFound } from "next/navigation";
import { PageTitle } from "../ui";
import { criticRecords, criticContexts, getHadiths } from "@/lib/queries";
import type { Statement, ContextLink } from "@/lib/criticMethods";
import Encyclopedia from "@/components/ilal/Encyclopedia";
import "@/components/ilal/ilal.css";
export const dynamic = "force-dynamic";
export default async function CriticsPage({
  searchParams,
}: {
  searchParams: Promise<{ hadith?: string; critic?: string }>;
}) {
  const { hadith, critic } = await searchParams;
  const [records, links, studies] = await Promise.all([
    criticRecords(),
    criticContexts(),
    getHadiths(),
  ]);
  const selected = studies.find((h) => String(h.id) === hadith);
  if (hadith && !selected) notFound();
  return (
    <>
      <PageTitle
        icon={BookOpen}
        tone="rose"
        title="الموسوعة التراكمية لمناهج النقاد"
        sub="استقرئ ألفاظ النقاد في مواضعها، وتتبع مصادر النقل وأوجه المقارنة عبر الأحاديث المفهرسة."
      />
      <section dir="rtl" className="ilal28">
        <form className="il-row">
          <label>
            نطاق الموسوعة
            <select name="hadith" defaultValue={hadith || ""}>
              <option value="">جميع الأحاديث والنقول</option>
              {studies.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.title}
                </option>
              ))}
            </select>
          </label>
          <button>تطبيق النطاق</button>
        </form>
        <Encyclopedia
          key={JSON.stringify([selected?.id, critic])}
          rows={records as unknown as Statement[]}
          links={links as unknown as ContextLink[]}
          hadith={selected?.id}
          studies={studies.map((h) => ({ id: h.id, title: h.title }))}
          initial={typeof critic === "string" ? critic : ""}
        />
      </section>
    </>
  );
}
