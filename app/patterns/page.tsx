import { Network } from "lucide-react";
import { notFound } from "next/navigation";
import { PageTitle } from "../ui";
import { loadPatterns } from "@/lib/patternData";
import Patterns from "@/components/ilal/Patterns";
import "@/components/ilal/ilal.css";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ hadith?: string }>;
}) {
  const { hadith } = await searchParams,
    data = await loadPatterns();
  if (hadith && !data.studies.some((h) => String(h.id) === hadith)) notFound();
  return (
    <>
      <PageTitle
        icon={Network}
        tone="accent"
        title="اكتشاف الأنماط الحديثية"
        sub="تتبّع تكرار الأسانيد والألفاظ والقرائن عبر الأبحاث، وراجع مواضع الاتفاق والاختلاف في مصادرها."
      />
      <Patterns
        key={hadith || "all"}
        data={data}
        initial={Number(hadith) || 0}
      />
    </>
  );
}
