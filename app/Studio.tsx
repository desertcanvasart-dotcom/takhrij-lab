"use client";
import ResearchBar from "./ResearchBar";
import { type Scope, rememberStudy } from "@/lib/studySession";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ArrowLeft, Search } from "lucide-react";
import { icons } from "./spaceIcons";
import {
  spaces,
  toolSpace,
  resolveTool,
  destination,
  presetFor,
} from "./spaces";
import { norm } from "@/lib/arabic";
const Active = createContext<string | null>(null);
/** الأداة المفتوحة الآن في صفحة المدار */
export const useActiveTool = () => useContext(Active);
type Reference = { id: number; code: string };
const ReportContext = createContext<Reference | null>(null);
export function ReportLink({ hadith }: { hadith: number }) {
  const ref = useContext(ReportContext);
  return (
    <a className="link" href={destination("report", hadith, ref?.id)}>
      التقرير العلمي
      {ref && (
        <>
          {" "}
          · <bdi>{ref.code}</bdi>
        </>
      )}
    </a>
  );
}
export function Pane({
  tools,
  children,
}: {
  tools: string;
  children: ReactNode;
}) {
  const tool = useContext(Active);
  if (!tool) return <>{children}</>;
  return (
    <div
      className="ws-pane"
      data-tools={tools}
      hidden={!tools.split(" ").includes(tool)}
    >
      {children}
    </div>
  );
}
export function jumpTo(id: string) {
  if (document.getElementById("ws-view") && location.hash !== "#" + id)
    location.hash = id;
  else document.getElementById(id)?.scrollIntoView({ block: "start" });
}
export default function Studio({
  children,
  hadith,
  madar,
  title,
  scope,
}: {
  scope: Scope;
  children: ReactNode;
  hadith: number;
  madar: number;
  title: string;
}) {
  const [tool, select] = useState("overview"),
    [query, search] = useState(""),
    [notice, tell] = useState("");
  const [reference, setReference] = useState<Reference | null>(null);
  const space = toolSpace(tool);
  const label = space.tools.find(([id]) => tool === id)?.[1];
  useEffect(() => {
    let frame = 0;
    let observer: MutationObserver | undefined;
    function follow() {
      observer?.disconnect();
      let anchor = "";
      try {
        anchor = decodeURIComponent(location.hash.slice(1));
      } catch {
        return;
      }
      if (anchor === "content") return;
      const target = anchor ? document.getElementById(anchor) : null;
      const route = target?.hasAttribute("data-route") || false;
      if (route && target?.dataset.routeId)
        rememberStudy({ reference: Number(target.dataset.routeId) });
      const next = resolveTool(anchor, route);
      const preset = presetFor(anchor);
      if (preset)
        window.dispatchEvent(
          new CustomEvent("routes:preset", { detail: preset }),
        );
      select(next);
      search("");
      const filtered = route && target?.hidden;
      tell(filtered ? "أُعيد ضبط مرشحات الطرق لإظهار الطريق المطلوب." : "");
      if (filtered) window.dispatchEvent(new Event("routes:reset"));
      try {
        localStorage.setItem(
          "takhrij:last-study",
          JSON.stringify({ madar, hadith, tool: next }),
        );
      } catch {}
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const view = document.getElementById("ws-view");
        const detail =
          target instanceof HTMLDetailsElement
            ? target
            : document.getElementById(next);
        if (detail instanceof HTMLDetailsElement) detail.open = true;
        if (!anchor) return;
        if (/^person-\d+$/.test(anchor))
          window.dispatchEvent(
            new CustomEvent("tree:narrator", {
              detail: Number(anchor.slice(7)),
            }),
          );
        if (/^decision-\d+$/.test(anchor))
          window.dispatchEvent(
            new CustomEvent("study:decision", {
              detail: Number(anchor.slice(9)),
            }),
          );
        if (/^note-\d+$/.test(anchor) && view && !target) {
          const ready = document.getElementById(anchor);
          if (ready) {
            ready.focus();
            ready.scrollIntoView({ block: "start" });
            return;
          }
          observer = new MutationObserver(() => {
            const hit = document.getElementById(anchor);
            if (hit) {
              observer?.disconnect();
              hit.focus();
              hit.scrollIntoView({ block: "start" });
            }
          });
          observer.observe(view, { childList: true, subtree: true });
        }
        const el =
          target &&
          (route ||
            anchor === "balance" ||
            /^(proof|critic|note)-/.test(anchor))
            ? target
            : view;
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ block: "start" });
      });
    }
    function repeated(e: MouseEvent) {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (
        a &&
        a.getAttribute("href") === location.hash &&
        !e.defaultPrevented &&
        !e.metaKey &&
        !e.ctrlKey
      )
        follow();
    }
    window.dispatchEvent(new Event("study:init"));
    follow();
    window.addEventListener("hashchange", follow);
    window.addEventListener("click", repeated);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("hashchange", follow);
      window.removeEventListener("click", repeated);
    };
  }, [madar, hadith]);
  const matches = spaces.flatMap((s) =>
    s.tools.filter(([, name]) =>
      norm(name + " " + s.label).includes(norm(query)),
    ),
  );
  return (
    <Active.Provider value={tool}>
      <ReportContext.Provider value={reference}>
        <div className="ws-studio">
          <aside className="ws-rail">
            <a className="ws-back" href={"/hadith/" + hadith}>
              كل مدارات الحديث <ArrowLeft size={16} />
            </a>
            <label className="ws-find">
              <Search size={16} />
              <input
                aria-label="البحث عن أداة"
                type="search"
                placeholder="ابحث عن أداة…"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <nav aria-label="مساحات المدار">
              {query ? (
                matches.length ? (
                  matches.map(([id, name]) => (
                    <a key={id} href={"#" + id} onClick={() => search("")}>
                      {name}
                    </a>
                  ))
                ) : (
                  <p>لا توجد أداة مطابقة</p>
                )
              ) : (
                spaces.map((s, i) => {
                  const Icon = icons[i];
                  return (
                    <div key={s.id}>
                      <a
                        className="ws-group"
                        href={"#" + s.tools[0][0]}
                        aria-current={s === space ? "true" : undefined}
                      >
                        <Icon size={18} />
                        {s.label}
                      </a>
                      {s === space && (
                        <div className="ws-sub">
                          {s.tools.map(([id, name]) => (
                            <a
                              key={id}
                              href={"#" + id}
                              aria-current={id === tool ? "page" : undefined}
                            >
                              {name}
                            </a>
                          ))}
                          {s.links.map(([url, name]) => (
                            <a
                              key={url}
                              href={destination(url, hadith, reference?.id)}
                            >
                              {name}
                              {url === "report" && reference && (
                                <>
                                  {" "}
                                  · <bdi>{reference.code}</bdi>
                                </>
                              )}{" "}
                              ↗
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </nav>
          </aside>
          <div className="ws-body">
            <nav className="ws-mobile" aria-label="اختيار مساحة العمل">
              <select
                aria-label="مساحة العمل"
                value={space.id}
                onChange={(e) =>
                  jumpTo(
                    spaces.find((s) => s.id === e.target.value)!.tools[0][0],
                  )
                }
              >
                {spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="الأداة"
                value={tool}
                onChange={(e) => jumpTo(e.target.value)}
              >
                {space.tools.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </nav>
            <div className="ws-advanced"><ResearchBar scope={scope} tool={tool} onReference={setReference} /></div>
            <div id="ws-view" tabIndex={-1}>
              <div className="ws-context">
                <a href={"/hadith/" + hadith}>الحديث</a> /{" "}
                <a href="#overview">{title}</a> / <span>{space.label}</span>
              </div>
              <div className="ws-heading">
                <h1>{tool === "overview" ? title : label}</h1>
                {tool !== "ilal-notes" && <a href="#ilal-notes">دفتر الباحث</a>}
              </div>
              <div className="ws-extras ws-advanced">
                {space.links.map(([url, name]) => (
                  <a key={url} href={destination(url, hadith, reference?.id)}>
                    {name}
                    {url === "report" && reference && (
                      <>
                        {" "}
                        · <bdi>{reference.code}</bdi>
                      </>
                    )}{" "}
                    ↗
                  </a>
                ))}
              </div>
              {notice && <p role="status">{notice}</p>}
              {children}
              <Pane tools="overview">
                <div className="ws-advanced">
                <h2 className="ws-title">كل أدوات الدراسة</h2>
                <div className="ws-launch">
                  {spaces.map((s, i) => {
                    const Icon = icons[i];
                    return (
                      <a
                        className="card"
                        key={s.id}
                        href={"#" + s.tools[i ? 0 : 1][0]}
                      >
                        <Icon size={20} />
                        <b>{i ? s.label : "لوحة التحقيق"}</b>
                        <small>
                          {i
                            ? s.hint
                            : "تابع المسائل المفتوحة وأولويات المراجعة."}
                        </small>
                      </a>
                    );
                  })}
                </div>
                </div>
              </Pane>
            </div>
          </div>
        </div>
      </ReportContext.Provider>
    </Active.Provider>
  );
}
