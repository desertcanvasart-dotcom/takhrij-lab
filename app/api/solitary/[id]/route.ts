import { supportPaths } from "@/lib/queries";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const cursor = new URL(request.url).searchParams.get("after") ?? "0";
  if (
    !/^[1-9]\d{0,9}$/.test(id) ||
    !/^\d{1,10}$/.test(cursor) ||
    Number(id) > 2147483647 ||
    Number(cursor) > 2147483647
  )
    return Response.json({}, { status: 400 });
  const rows = await supportPaths(Number(cursor), null, Number(id));
  return Response.json(
    { rows, next: rows.length === 200 ? rows.at(-1)!.id : null },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
