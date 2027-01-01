"use client";
// شريط التصفية: يصفّي المصفوفة وقائمة الطرق معًا.
// إذا اختير راوٍ وصيغة معًا فالصيغة صيغته هو عن شيخه (لتتبع تصريح المدلس بالسماع).
import { useEffect, useMemo, useState } from "react";
import { Filter, RotateCcw } from "lucide-react";
import { SIGHA } from "@/lib/sigha";

export type FRoute = { slug: string; status: string | null; hasText: boolean; usable: string | null; nids: number[]; ph: Record<number, string[]> };
export default function Filters({ routes, narrators }: { routes: FRoute[]; narrators: { id: number; name: string; n: number }[] }) {
  const statuses = [...new Set(routes.map((r) => r.status ?? "—"))];
  const [st, setSt] = useState<string[]>(statuses);
  const [text, setText] = useState<"all" | "yes" | "no">("all");
  const [nar, setNar] = useState<number | "">("");
  const [mode, setMode] = useState<"in" | "out">("in");
  const [sig, setSig] = useState<string>("");
  const [hideWeak, setHideWeak] = useState(false);

  const visible = useMemo(() => new Set(routes.filter((r) => {
    if (!st.includes(r.status ?? "—")) return false;
    if (text === "yes" && !r.hasText) return false;
    if (text === "no" && r.hasText) return false;
    if (hideWeak && r.usable === "لا يُستشهد به") return false;
    if (nar !== "") {
      const has = r.nids.includes(nar);
      if (mode === "in" ? !has : has) return false;
    }
    if (sig) {
      const pool = nar !== "" && mode === "in" ? r.ph[nar] ?? [] : Object.values(r.ph).flat();
      if (!pool.includes(sig)) return false;
    }
    return true;
  }).map((r) => r.slug)), [routes, st, text, nar, mode, sig, hideWeak]);

  useEffect(() => {
    document.querySelectorAll<HTMLElement>("[data-route]").forEach((el) => { el.hidden = !visible.has(el.dataset.route!); });
    window.dispatchEvent(new CustomEvent("routes:filter", { detail: [...visible] }));
  }, [visible]);

  const active = st.length !== statuses.length || text !== "all" || nar !== "" || sig !== "" || hideWeak;
  const reset = () => { setSt(statuses); setText("all"); setNar(""); setMode("in"); setSig(""); setHideWeak(false); };
  useEffect(() => {
    window.addEventListener("routes:reset",reset)
    return ()=>window.removeEventListener("routes:reset",reset)
  },[reset])
  const chip = (on: boolean, label: string, f: () => void) => (
    <button key={label} onClick={f} className={`chip ${on ? "chip-accent" : ""} hover:border-[var(--accent)]`}>{label}</button>
  );
  return (
    <div className="card !py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" style={{ background: "#fffefa" }}>
      <span className="inline-flex items-center gap-1 font-semibold"><Filter size={15} className="text-[var(--accent)]" />تصفية الطرق</span>
      <span className="inline-flex items-center gap-1.5">{statuses.map((s) => chip(st.includes(s), s, () => setSt(st.includes(s) ? st.filter((x) => x !== s) : [...st, s])))}</span>
      <span className="inline-flex items-center gap-1.5">
        {chip(text === "yes", "له نص", () => setText(text === "yes" ? "all" : "yes"))}
        {chip(text === "no", "بلا نص", () => setText(text === "no" ? "all" : "no"))}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <select aria-label="اشتمال الطريق على الراوي" value={mode} onChange={(e) => setMode(e.target.value as "in" | "out")} className="field px-1.5 py-1">
          <option value="in">يمرّ بـ</option><option value="out">لا يمرّ بـ</option>
        </select>
        <select aria-label="الراوي" value={nar} onChange={(e) => setNar(e.target.value ? Number(e.target.value) : "")} className="field px-1.5 py-1 max-w-[14rem]">
          <option value="">أي راوٍ</option>
          {narrators.map((n) => <option key={n.id} value={n.id}>{n.name} ({n.n})</option>)}
        </select>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="text-[var(--muted)]">{nar !== "" && mode === "in" ? "وصيغته عن شيخه" : "في إسناده صيغة"}</span>
        <select aria-label="صيغة الأداء" value={sig} onChange={(e) => setSig(e.target.value)} className="field px-1.5 py-1">
          <option value="">أي صيغة</option>{SIGHA.map((x) => <option key={x}>{x}</option>)}
        </select>
      </span>
      {routes.some((r) => r.usable === "لا يُستشهد به") && chip(hideWeak, "أخفِ ما لا يُستشهد به", () => setHideWeak(!hideWeak))}
      <span className="ms-auto text-[var(--muted)]">يظهر <b className="text-[var(--ink)]">{visible.size}</b> من {routes.length}</span>
      {active && <button onClick={reset} className="chip hover:border-[var(--accent)]"><RotateCcw />إعادة</button>}
    </div>
  );
}
