"use client";
// «النص كما في المصدر»: يُجلب عند الفتح فقط، فلا تحمل الصفحة نصوص كل المصادر مسبقًا
import { useState } from "react";
import { ScrollText } from "lucide-react";

export default function SourceText({ location }: { location: number }) {
  const [raw, setRaw] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  const load = () => {
    if (raw || state === "loading") return;
    setState("loading");
    fetch(`/api/witness/${location}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { setRaw(j.raw); setState("idle"); }).catch(() => setState("failed"));
  };
  return (
    <details className="mt-1" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) load(); }}>
      <summary className="text-xs link cursor-pointer inline-flex items-center gap-1"><ScrollText size={13} />النص كما في المصدر</summary>
      {raw ? <p className="nass whitespace-pre-wrap mt-1">{raw}</p>
        : <p className="text-xs text-[var(--muted)] mt-1">{state === "failed" ? "تعذّر تحميل النص." : "جارٍ التحميل…"}</p>}
    </details>
  );
}
