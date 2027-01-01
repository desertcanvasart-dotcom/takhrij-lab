import { topics, type Topic } from "@/lib/assistant";
import { research } from "@/lib/assistantData";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const valid = (n: unknown) =>
  n == null ||
  (typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 2147483647);
export async function POST(request: Request) {
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return reply(null, 403);
  if (Number(request.headers.get("content-length")) > 4096)
    return reply(null, 413);
  const body = await request.json().catch(() => null);
  const { question, mode = "auto", cluster = null, hadith = null } = body ?? {};
  if (
    typeof question !== "string" ||
    !question.trim() ||
    question.length > 400 ||
    typeof mode !== "string" ||
    !Object.hasOwn(topics, mode) ||
    !valid(cluster) ||
    !valid(hadith)
  )
    return reply(null, 400);
  const result = await research(question, mode as Topic, hadith, cluster);
  return reply(result, result ? 200 : 404);
}
