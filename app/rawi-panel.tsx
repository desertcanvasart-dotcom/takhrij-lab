"use client";
// لوحة الراوي الجانبية: أي عنصر فيه data-rawi يفتحها دون مغادرة الصفحة (Ctrl/⌘ تفتح الترجمة كاملة).
// ومعها إبراز العنصر الذي يُقفز إليه برابط # وفتحه إن كان مطويًا.
import { useEffect, useState } from "react";
import Link from "next/link";
import { X, ExternalLink, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { gradeClass, GRADE_LEGEND } from "@/lib/grade";

type Card = { id: number; heading: string; grade: string | null; tabaqa: string | null; codes: string | null; death: number | null;
  taqrib: string | null; tk_no: number; taqrib_no: number | null; forms: string[]; shuyukh: number; talamidh: number };

export default function RawiPanel() {
  const [id, setId] = useState<number | null>(null);
  const [card, setCard] = useState<Card | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest("[data-rawi]") as HTMLElement | null;
      if (!el || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      setId(Number(el.dataset.rawi));
    };
    const onOpen = (e: Event) => setId((e as CustomEvent<number>).detail);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setId(null); };
    document.addEventListener("click", onClick);
    window.addEventListener("rawi:open", onOpen);
    document.addEventListener("keydown", onKey);

    // القفز إلى عنصر: يُفتح إن كان <details> ويُبرز لحظات
    const focusHash = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      if (!h) return;
      const el = document.getElementById(h);
      if (!el) return;
      if (el.tagName === "DETAILS") (el as HTMLDetailsElement).open = true;
      el.closest("details")?.setAttribute("open", "");
      el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    focusHash();
    window.addEventListener("hashchange", focusHash);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("rawi:open", onOpen);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("hashchange", focusHash);
    };
  }, []);

  useEffect(() => {
    if (id === null) return;
    setCard(null);
    fetch(`/api/rawi/${id}`).then((r) => r.json()).then(setCard).catch(() => setCard(null));
  }, [id]);

  if (id === null) return null;
  const gc = card ? gradeClass(card.grade) : "none";
  return (
    <aside className="rawi-panel" role="dialog" aria-label="ترجمة الراوي">
      <div className="flex items-start gap-2">
        <div className="flex-1 font-bold leading-snug">{card?.heading ?? "…"}</div>
        <button onClick={() => setId(null)} className="chip hover:border-[var(--accent)]" aria-label="إغلاق"><X />إغلاق</button>
      </div>
      {card && <>
        <div className="flex flex-wrap gap-1.5 mt-2 items-center">
          {card.grade && <span className={`chip g-chip g-${gc}`}>{card.grade}</span>}
          {card.death && <span className="chip">ت {card.death}هـ</span>}
          {card.tabaqa && <span className="chip">الطبقة {card.tabaqa}</span>}
          {card.codes && <span className="chip chip-warn">{card.codes}</span>}
        </div>
        {card.taqrib && (
          <div className="mt-3 text-sm">
            <div className="text-xs text-[var(--muted)] mb-0.5">التقريب {card.taqrib_no ?? ""}</div>
            <p className="nass !text-base">«{card.taqrib}»</p>
          </div>
        )}
        {card.forms.length > 0 && (
          <div className="mt-3">
            <div className="text-xs text-[var(--muted)] mb-1">يرد في الأسانيد باسم</div>
            <div className="flex flex-wrap gap-1">{card.forms.map((f) => <span key={f} className="chip">{f}</span>)}</div>
          </div>
        )}
        <div className="flex gap-3 mt-3 text-sm">
          <span className="inline-flex items-center gap-1"><ArrowDownToLine size={14} className="text-[var(--info)]" />{card.shuyukh} شيخًا</span>
          <span className="inline-flex items-center gap-1"><ArrowUpFromLine size={14} className="text-[var(--info)]" />{card.talamidh} تلميذًا</span>
          <span className="text-xs text-[var(--muted)] ms-auto">تهذيب الكمال {card.tk_no}</span>
        </div>
        <Link href={`/rawi/${card.id}`} className="btn mt-4 !py-1.5 text-sm"><ExternalLink size={15} />الترجمة كاملة: الشيوخ والتلاميذ وأقوال الأئمة</Link>
        <p className="text-xs text-[var(--muted)] mt-3">التعريف بالراوي اقتراح آلي من تهذيب الكمال، واللون من لفظ ابن حجر في التقريب؛ ليس حكمًا على الحديث.</p>
      </>}
    </aside>
  );
}

export function GradeLegend() {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
      {GRADE_LEGEND.map(([k, t]) => <span key={k} className="inline-flex items-center gap-1"><span className={`g-dot g-${k}`} />{t}</span>)}
      <span>· الألوان من ألفاظ التقريب، وليست حكمًا</span>
    </div>
  );
}
