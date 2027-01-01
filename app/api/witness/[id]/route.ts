// نص المصدر كما هو لموضع واحد، يُطلب حين يفتح الباحث «النص كما في المصدر»
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({}, { status: 400 });
  const [w] = await sql`select raw_text as raw from takhrij.witnesses where location_id = ${id} order by id limit 1`;
  return w ? NextResponse.json(w) : NextResponse.json({}, { status: 404 });
}
