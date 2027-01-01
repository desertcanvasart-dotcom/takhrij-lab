import { lookup } from "@/lib/universal";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return reply([], 403);
  const body = await request.json().catch(() => null);
  const id = body?.madar ?? null;
  if (
    typeof body?.q !== "string" ||
    body.q.length > 120 ||
    (id !== null && (!Number.isInteger(id) || id < 1 || id > 2147483647))
  )
    return reply([], 400);
  try {
    return reply(await lookup(body.q, id));
  } catch {
    return reply([], 503);
  }
}
