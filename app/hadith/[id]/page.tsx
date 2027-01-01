import { notFound } from "next/navigation";
import { getHadith } from "@/lib/queries";
import Hub from "../../Hub";
export const dynamic = "force-dynamic";
export default async function HadithPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ space?: string; tool?: string }>;
}) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) notFound();
  const data = await getHadith(id);
  if (!data) notFound();
  const { hadith, madars } = data;
  const { space, tool } = await searchParams;
  return (
    <Hub
      study={{ id: hadith.id, title: hadith.title }}
      area={space}
      start={tool}
      items={madars.map((m) => ({
        id: m.id,
        title: m.sahabi ? "حديث " + m.sahabi : m.label,
        intro: m.sahabi ? m.label : undefined,
        parent: madars.find((p) => p.id === m.parent_id)?.label,
        routes: m.routes,
        with_text: m.with_text,
        verdict: m.verdict,
      }))}
    />
  );
}
