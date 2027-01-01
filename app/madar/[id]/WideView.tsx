"use client";
import { useRef, useState, type ReactNode } from "react";

export default function WideView({
  tree = false,
  children,
}: {
  tree?: boolean;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [fit, toggle] = useState(false);
  function move(end: boolean) {
    const el = panel.current;
    if (!el) return;
    toggle(false);
    requestAnimationFrame(() => {
      el.scrollLeft = end ? -el.scrollWidth : 0;
      el.focus({ preventScroll: true });
    });
  }
  const label = tree ? "شجرة الطرق" : "مصفوفة الأسانيد";
  return (
    <>
      <div className="wide-tools">
        <button className="chip" onClick={() => move(false)}>
          {tree ? "جهة الصحابة" : "أول السند"}
        </button>
        {tree && (
          <button
            className="chip"
            aria-pressed={fit}
            onClick={() => toggle(!fit)}
          >
            {fit ? "الحجم الأصلي" : "ملاءمة العرض"}
          </button>
        )}
        <button className="chip" onClick={() => move(true)}>
          جهة المصادر
        </button>
        <small>مرّر أفقيًا لتتبّع السند</small>
      </div>
      <div
        ref={panel}
        tabIndex={0}
        role="region"
        aria-label={label}
        className={
          tree
            ? fit
              ? "tree-fit overflow-auto"
              : "overflow-auto"
            : "overflow-auto max-h-[75vh]"
        }
      >
        {children}
      </div>
    </>
  );
}
