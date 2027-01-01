import { sql } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getHadith, getMadar } from "@/lib/queries";
import { adapt, type Query } from "@/components/ilal/engine";
import { researchData } from "@/components/ilal/research";
import { audit, levels } from "@/components/ilal/auditRules";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) notFound();
  const data = await getHadith(id);
  if (!data) notFound();
  const unassigned =
    await sql`select coalesce(r.slug,r.id::text) as code from routes r where r.hadith_id=${id} and not exists (select 1 from clusters c where c.id=r.cluster_id and c.hadith_id=r.hadith_id) order by r.id`;
  const cards = [];
  for (const m of data.madars.filter((m) => !m.parent_id)) {
    const d = await getMadar(m.id);
    if (!d) continue;
    const study = adapt(d as unknown as Query);
    const result = audit(
      study,
      researchData(d.profiles, [], d.pairs, d.ikhtilatStudents),
    );
    cards.push(
      <Link
        className="card block card-hover"
        href={`/madar/${m.id}#audit`}
        key={m.id}
      >
        <h2 className="text-lg font-bold">
          {m.label || m.sahabi || "مدار " + m.id}
        </h2>
        <p>
          {study.routes.length} طريقًا · {result.alerts.length} تنبيهًا
        </p>
        <div className="flex gap-2 flex-wrap my-3">
          {levels.map((l, i) => (
            <span className="chip" key={l}>
              {l} · {result.alerts.filter((a) => a.level === i).length}
            </span>
          ))}
        </div>
        <span className="link">مراجعة الأدلة والقرارات ←</span>
      </Link>,
    );
  }
  return (
    <div>
      <Link className="link" href={"/hadith/" + id}>
        العودة إلى الحديث
      </Link>
      <h1 className="nass text-3xl font-bold my-3">
        التدقيق العلمي · {data.hadith.title}
      </h1>
      <p className="mb-4">
        تشمل الأعداد كل مدار وفروعه قبل احتساب قرارات دفترك. قد يتكرر تنبيه
        الصلة المشتركة بين المدارات. افتح المدار لمراجعة الحالات الخاصة بك.
      </p>
      {!!unassigned.length && (
        <p className="card mb-4">
          طرق تحتاج إلى ربط بمدار قبل تدقيقها ·{" "}
          {unassigned.map((r) => r.code).join("، ")}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {cards.length ? cards : "لا توجد مدارات مفهرسة لهذا الحديث بعد."}
      </div>
    </div>
  );
}
