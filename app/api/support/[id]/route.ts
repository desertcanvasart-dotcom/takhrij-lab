import { supportPaths } from "@/lib/queries";
import { discover, readings, type Path } from "@/lib/corroboration";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const q = new URL(request.url).searchParams;
  const values = [id, q.get("pivot"), q.get("text"), q.get("after") ?? "0"];
  const invalid = () =>
    Response.json(
      { error: "تحقق من الطريق والراوي والنص المختار" },
      { status: 400 },
    );
  if (
    values.some((x) => !x || !/^\d{1,10}$/.test(x) || Number(x) > 2147483647) ||
    !Number(id)
  )
    return invalid();
  const [route, pivot, text, after] = values.map(Number);
  const [base] = (await supportPaths(0, route)) as unknown as Path[];
  if (!base) return Response.json({}, { status: 404 });
  const reading = readings(base).find((x) => (x.id ?? 0) === text);
  if (!reading || !base.chain[pivot] || pivot >= base.chain.length - 1)
    return invalid();
  const batch = (await supportPaths(after, null)) as unknown as Path[];
  let result;
  try {
    result = discover(base, pivot, reading, batch);
  } catch {
    return invalid();
  }
  return Response.json(
    {
      ...result,
      reading,
      checked: batch.filter((x) => x.id !== route).length,
      next: batch.length === 200 ? batch.at(-1)!.id : null,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
