import { criticRecords } from "@/lib/queries";
export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json(await criticRecords(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
