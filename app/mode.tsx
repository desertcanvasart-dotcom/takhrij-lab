"use client";
// بسيط / متقدم: البسيط يخفي قائمة المساحات الجانبية وما شابهها، ويبقي الحديث والأدوات الأربع الرئيسة.
import { useEffect, useState } from "react";

const KEY = "takhrij:mode";
export type Mode = "simple" | "advanced";

export function ModeToggle() {
  const [mode, setMode] = useState<Mode>("simple");
  useEffect(() => {
    try { setMode((localStorage.getItem(KEY) as Mode) || "simple"); } catch {}
  }, []);
  const pick = (m: Mode) => {
    setMode(m);
    document.documentElement.dataset.mode = m;
    try { localStorage.setItem(KEY, m); } catch {}
  };
  return (
    <div role="group" aria-label="طريقة العرض" className="mode-toggle">
      <button type="button" aria-pressed={mode === "simple"} onClick={() => pick("simple")}>بسيط</button>
      <button type="button" aria-pressed={mode === "advanced"} onClick={() => pick("advanced")}>متقدم</button>
    </div>
  );
}

/** يُضبط قبل الرسم لئلا تومض القائمة الجانبية */
export const modeScript = `try{document.documentElement.dataset.mode=localStorage.getItem("${KEY}")||"simple"}catch(e){document.documentElement.dataset.mode="simple"}`;
