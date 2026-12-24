import { SlidersHorizontal, CheckCircle2, Hourglass } from "lucide-react";
import { getPolicies } from "@/lib/queries";
import { PageTitle } from "../ui";

export const dynamic = "force-dynamic";

export default async function Settings() {
  const policies = await getPolicies();
  return (
    <div>
      <PageTitle icon={SlidersHorizontal} tone="warn" title="إعدادات المسائل الخلافية" sub="ما دام الإعداد فارغًا تعرض الأداة الأقوال كلها. وإذا قرر المراجع تغيّر الإعداد وحده." />
      <table className="tbl card">
        <thead><tr><th>المسألة</th><th>الأقوال</th><th>القرار</th><th>المصدر</th></tr></thead>
        <tbody>
          {policies.map((p) => (
            <tr key={p.key}>
              <td className="font-medium">{p.question}</td>
              <td className="text-sm">{(p.options as string[]).join(" · ")}</td>
              <td className="w-48">{p.value ? <span className="chip chip-accent"><CheckCircle2 />{p.value}</span> : <span className="chip chip-warn"><Hourglass />ينتظر قرار المراجع</span>}</td>
              <td className="text-sm text-[var(--muted)]">{p.decided_by ? `${p.decided_by} — ${p.source ?? ""}` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
