import { narratorImpact } from "@/lib/queries";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647)
    return Response.json({}, { status: 400 });
  return Response.json(await narratorImpact(Number(id)), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
