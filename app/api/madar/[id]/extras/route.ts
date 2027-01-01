// بيانات الأدوات الثقيلة في صفحة المدار (أدوات التحقيق والمقارنة اللفظية)، تُطلب بعد ظهور الصفحة
// بدل أن تُرسل معها، فتخف الصفحة ويسرع فتحها.
import { NextResponse } from "next/server";
import { getMadar, getPolicies } from "@/lib/queries";
import { mapNarrators } from "@/lib/rijal";
import { researchData } from "@/components/ilal/research";
import { adapt as adaptIlal } from "@/components/ilal/engine";
import { readings } from "@/lib/diff";
import { orderRoutes } from "@/lib/madarOrder";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({}, { status: 400 });
  const [d, policies] = await Promise.all([getMadar(id), getPolicies()]);
  if (!d) return NextResponse.json({}, { status: 404 });
  const briefs = await mapNarrators(d.links).catch(() => ({}));
  const routes = orderRoutes(d.routes, d.sources);
  const ws = readings(routes as unknown as Parameters<typeof readings>[0], d.sources as unknown as Parameters<typeof readings>[1]);
  return NextResponse.json({
    ilal: { study: adaptIlal(d, briefs), context: researchData(d.profiles, policies, d.pairs, d.ikhtilatStudents) },
    compare: { ws, links: d.links.map(({ route_id, location_id, narrator_id, display_name, position }) => ({ route_id, location_id, narrator_id, display_name, position })) },
  }, { headers: { "Cache-Control": "private, no-store" } });
}
