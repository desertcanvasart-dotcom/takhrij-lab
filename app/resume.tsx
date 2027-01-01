"use client";
// «تابع من حيث توقفت»: آخر مدار فُتح في هذا المتصفح
import { useEffect, useState } from "react";

export default function Resume() {
  const [last, set] = useState<{ madar: number; hadith: number } | null>(null);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("takhrij:last-study") || "null");
      if (v && Number.isSafeInteger(v.madar)) set(v);
    } catch {}
  }, []);
  if (!last) return null;
  return <a className="home-resume" href={`/madar/${last.madar}`}>تابع من حيث توقفت: المدار {last.madar} ←</a>;
}
