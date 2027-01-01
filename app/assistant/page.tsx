import { notFound } from "next/navigation";
import { getHadiths } from "@/lib/queries";
import Assistant from "@/components/ilal/Assistant";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ hadith?: string }>;
}) {
  const { hadith } = await searchParams;
  const rows = await getHadiths();
  const selected = rows.find((r) => String(r.id) === hadith);
  if (hadith && !selected) notFound();
  return (
    <div className="ilal28 max-w-4xl mx-auto">
      <form className="il-row">
        <label>
          نطاق البحث
          <select name="hadith" defaultValue={hadith || ""}>
            <option value="">جميع الأحاديث</option>
            {rows.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
        <button>تطبيق النطاق</button>
      </form>
      <Assistant
        key={selected?.id ?? 0}
        hadith={selected?.id}
        label={selected?.title}
      />
    </div>
  );
}
