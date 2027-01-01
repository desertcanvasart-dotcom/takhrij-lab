"use server";
// حكم الباحث على صلاحية الطريق للاعتبار
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";

export async function setUsable(form: FormData) {
  const route = Number(form.get("route"));
  const madar = Number(form.get("madar"));
  const v = String(form.get("usable") || "");
  const usable = v === "يُستشهد به" || v === "لا يُستشهد به" ? v : null;
  const reason = String(form.get("reason") || "").trim() || null;
  try {
    const saved=await sql`update takhrij.routes set usable = ${usable}, usable_reason = ${reason}, usable_by = 'الباحث', usable_at = now() where id = ${route} returning id`;
    if (!saved.length) return false;
  } catch (e) {
    console.error("setUsable: شغّل db/009_step3.sql أولًا", e);
    return false;
  }
  revalidatePath(`/madar/${madar}`);
  return true;
}

/** الباحث يختار اللفظ المعتمد للحديث: يظهر في رأس صفحة الحديث والمدار وبطاقة الصفحة الرئيسة */
export async function setLeadMatn(form: FormData) {
  const hadith = Number(form.get("hadith"));
  const location = Number(form.get("location"));
  const madar = Number(form.get("madar"));
  const clear = form.get("clear") === "1";
  if (!Number.isSafeInteger(hadith) || (!clear && !Number.isSafeInteger(location))) return;
  await sql`update takhrij.hadiths set leading_matn_location = ${clear ? null : location} where id = ${hadith}`;
  revalidatePath(`/madar/${madar}`);
  revalidatePath(`/hadith/${hadith}`);
  revalidatePath("/");
}
