"use client";
// يحمّل أدوات التحقيق والمقارنة بعد ظهور الصفحة: فورًا إن فُتحت إحداها، وإلا حين يفرغ المتصفح.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";

// شيفرة الأدوات نفسها لا تُحمَّل إلا عند الحاجة
const Ilal = dynamic(() => import("@/components/ilal/Ilal"), { ssr: false, loading: () => <Waiting failed={false} /> });
const Compare = dynamic(() => import("./compare"), { ssr: false, loading: () => <Waiting failed={false} /> });
import { useActiveTool } from "../../Studio";

type Extras = { ilal: { study: never; context: never }; compare: { ws: never; links: never } };
const Ctx = createContext<{ data: Extras | null; failed: boolean; need: () => void }>({ data: null, failed: false, need: () => {} });

export function ExtrasProvider({ madar, children }: { madar: number; children: ReactNode }) {
  const [data, setData] = useState<Extras | null>(null);
  const [failed, setFailed] = useState(false);
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const t = w.requestIdleCallback ? w.requestIdleCallback(() => setWanted(true), { timeout: 2500 }) : window.setTimeout(() => setWanted(true), 1200);
    return () => { if (!w.requestIdleCallback) clearTimeout(t); };
  }, []);
  useEffect(() => {
    if (!wanted || data) return;
    let stop = false;
    fetch(`/api/madar/${madar}/extras`).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { if (!stop) setData(j); }).catch(() => { if (!stop) setFailed(true); });
    return () => { stop = true; };
  }, [wanted, data, madar]);
  return <Ctx.Provider value={{ data, failed, need: () => setWanted(true) }}>{children}</Ctx.Provider>;
}

function Waiting({ failed }: { failed: boolean }) {
  return <p className="text-sm text-[var(--muted)] py-6">{failed ? "تعذّر تحميل الأداة. أعد تحميل الصفحة." : "جارٍ تحميل الأداة…"}</p>;
}

/** يُطلب التحميل فورًا إن كانت أداة من أدوات هذا الجزء مفتوحة */
function useNeed(tools: string) {
  const { need } = useContext(Ctx);
  const tool = useActiveTool();
  useEffect(() => { if (tool && tools.split(" ").includes(tool)) need(); }, [tool, tools, need]);
}

export function LazyIlal({ tools }: { tools: string }) {
  useNeed(tools);
  const { data, failed } = useContext(Ctx);
  return data ? <Ilal study={data.ilal.study} context={data.ilal.context} /> : <Waiting failed={failed} />;
}

export function LazyCompare() {
  useNeed("matn");
  const { data, failed } = useContext(Ctx);
  return data ? <Compare ws={data.compare.ws} links={data.compare.links} /> : <Waiting failed={failed} />;
}
