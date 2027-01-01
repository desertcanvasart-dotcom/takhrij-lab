import { getHadiths } from "@/lib/queries";
import Hub from "./Hub";
export const dynamic = "force-dynamic";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ space?: string }>;
}) {
  const { space } = await searchParams;
  const rows = await getHadiths();
  return (
    <Hub
      area={space}
      items={rows.map((h) => ({
        id: h.id,
        title: h.title,
        madars: h.madars,
        routes: h.routes,
        with_text: h.with_text,
      }))}
    />
  );
}
