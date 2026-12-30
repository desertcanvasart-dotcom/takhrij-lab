"use client";
// ضع روايتين جنبًا إلى جنب: الأصفر ما انفرد به النص، والأحمر لفظ في الروايتين في غير موضعه، والخط تحت المشترك.
import { useMemo, useState } from "react";
import { diff, similarity, type Tok } from "@/lib/diff";

export type Witness = { key: string; slug: string; status: string | null; label: string; raw: string; matn: string };

function Text({ toks }: { toks: Tok[] }) {
  return <p className="nass">{toks.map((t, i) => t.k === "space" ? t.t : <span key={i} className={`df-${t.k}`}>{t.t}</span>)}</p>;
}

export default function Compare({ ws }: { ws: Witness[] }) {
  const firstOther = Math.max(0, ws.findIndex((w) => w.status !== ws[0]?.status));
  const [a, setA] = useState(ws[0]?.key);
  const [b, setB] = useState(ws[firstOther === 0 ? Math.min(1, ws.length - 1) : firstOther]?.key);
  const [full, setFull] = useState(false);
  const A = ws.find((w) => w.key === a), B = ws.find((w) => w.key === b);
  const res = useMemo(() => (A && B ? diff(full ? A.raw : A.matn || A.raw, full ? B.raw : B.matn || B.raw) : null), [A, B, full]);
  if (ws.length < 2) return <p className="text-sm text-[var(--muted)]">لا يوجد نصّان من المصادر للمقارنة بعد.</p>;

  const pick = (v: string | undefined, set: (k: string) => void, title: string) => (
    <label className="flex-1 min-w-[16rem] text-sm">
      <span className="text-[var(--muted)]">{title}</span>
      <select value={v} onChange={(e) => set(e.target.value)} className="field w-full mt-1 px-2 py-1.5">
        {ws.map((w) => <option key={w.key} value={w.key}>{w.slug} · {w.status ?? ""} · {w.label}</option>)}
      </select>
    </label>
  );
  return (
    <div className="card">
      <div className="flex flex-wrap gap-3 items-end">
        {pick(a, setA, "الرواية الأولى")}
        {pick(b, setB, "الرواية الثانية")}
        <label className="text-sm inline-flex items-center gap-1.5 pb-2"><input type="checkbox" checked={full} onChange={(e) => setFull(e.target.checked)} />بالإسناد</label>
      </div>
      <div className="flex flex-wrap gap-4 items-center text-xs text-[var(--muted)] mt-3">
        <span className="inline-flex items-center gap-1"><span className="df-only px-2">لفظ</span>في هذه الرواية وحدها</span>
        <span className="inline-flex items-center gap-1"><span className="df-moved px-2">لفظ</span>في الروايتين، في غير موضعه</span>
        <span className="inline-flex items-center gap-1"><span className="df-same px-2">لفظ</span>في الروايتين</span>
        {res && <span className="ms-auto">التوافق في الألفاظ نحو {similarity(res[0], res[1])}٪ (حساب آلي للتنبيه، لا للترجيح)</span>}
      </div>
      {res && A && B && (
        <div className="grid md:grid-cols-2 gap-3 mt-3">
          {([[A, res[0]], [B, res[1]]] as const).map(([w, toks]) => (
            <div key={w.key} className="rounded-lg border border-[var(--line)] p-3" style={{ background: "#fffdf6" }}>
              <div className="text-sm font-semibold mb-1"><a href={`#${w.slug}`} className="link">{w.slug}</a> <span className="chip ms-1">{w.status}</span> <span className="text-[var(--muted)] font-normal">{w.label}</span></div>
              <Text toks={toks} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
