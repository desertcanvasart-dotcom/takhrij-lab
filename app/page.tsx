import { getHadiths, getLibraryCounts } from "@/lib/queries";
import { HomeSimple } from "./simple-views";
import Hub from "./Hub";
export const dynamic = "force-dynamic";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ space?: string; tool?:string }>;
}) {
  const { space,tool } = await searchParams;
  const [rows, counts] = await Promise.all([getHadiths(), getLibraryCounts()]);
  return (
    <>
    <div className="ws-simple"><HomeSimple counts={counts} items={rows.map((h) => ({ id: h.id, title: h.title, madars: h.madars, routes: h.routes, with_text: h.with_text, critics: h.critics ?? 0, lead: h.lead ?? null }))} /></div>
    <div className="ws-advanced">
    <Hub
      area={space} start={tool}
      items={rows.map((h) => ({
        id: h.id,
        title: h.title,
        madars: h.madars,
        routes: h.routes,
        with_text: h.with_text,
      }))}
    />
    </div>
    </>
  );
}
