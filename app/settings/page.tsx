import { getPolicies } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Settings() {
  const policies = await getPolicies();
  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">إعدادات المسائل الخلافية</h1>
      <p className="text-[var(--muted)] mb-6">ما دام الإعداد فارغًا تعرض الأداة الأقوال كلها. وإذا قرر المراجع تغيّر الإعداد وحده.</p>
      <table className="grid card">
        <thead><tr><th>المسألة</th><th>الأقوال</th><th>القرار</th><th>المصدر</th></tr></thead>
        <tbody>
          {policies.map((p) => (
            <tr key={p.key}>
              <td>{p.question}</td>
              <td className="text-sm">{(p.options as string[]).join(" · ")}</td>
              <td>{p.value ? <span className="chip chip-accent">{p.value}</span> : <span className="chip chip-warn">ينتظر قرار المراجع</span>}</td>
              <td className="text-sm text-[var(--muted)]">{p.decided_by ? `${p.decided_by} — ${p.source ?? ""}` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
