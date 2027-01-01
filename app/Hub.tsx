"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  Search,
  GitFork,
  Route,
  FileCheck2,
  History,
} from "lucide-react";
import { norm } from "@/lib/arabic";
import { spaces, destination, toolSpace } from "./spaces";
import { icons } from "./spaceIcons";
type Item = {
  id: number;
  title: string;
  routes: number;
  with_text: number;
  madars?: number;
  intro?: string;
  verdict?: string;
  parent?: string;
};
type Props = {
  items: Item[];
  study?: { id: number; title: string };
  area?: string;
  start?: string;
};
export default function Hub(props: Props) {
  const { area, start, study } = props;
  return (
    <Directory key={JSON.stringify([area, start, study?.id])} {...props} />
  );
}
function Directory({ items, study, area, start }: Props) {
  const space = spaces.find((s) => s.id === area) || spaces[0];
  const Icon = icons[spaces.indexOf(space)];
  const [tool, pick] = useState(
    space.tools.find(([id]) => id === start)?.[0] || space.tools[0][0],
  );
  const [query, search] = useState("");
  const [last, resume] = useState<{
    madar: number;
    hadith: number;
    tool: string;
  }>();
  useEffect(() => {
    try {
      const v = JSON.parse(
        localStorage.getItem("takhrij:last-study") || "null",
      );
      if (
        v &&
        Number.isSafeInteger(v.madar) &&
        items.some((item) => item.id === (study ? v.madar : v.hadith)) &&
        toolSpace(v.tool).tools.some(([id]) => id === v.tool)
      )
        resume(v);
    } catch {}
  }, [items, study]);
  const visible = items.filter((i) =>
    norm([i.title, i.parent, i.intro, i.id].join(" ")).includes(norm(query)),
  );
  const links = space.links
    .map(([url, label]) => ({ url: destination(url, study?.id), label }))
    .filter((x) => x.url);
  const overview = space.id === "overview";
  const count = items.reduce((n, item) => n + item.routes, 0);
  const texts = items.reduce((n, item) => n + item.with_text, 0);
  const lastTool =
    last && toolSpace(last.tool).tools.find(([id]) => id === last.tool)?.[1];
  return (
    <div className="ws-hub">
      {study && (
        <Link href="/" className="ws-back">
          الأحاديث <ArrowLeft size={16} />
        </Link>
      )}
      <section className="ws-hero">
        <div>
          <div className="ws-eyebrow">
            <Icon size={19} />
            {space.label}
          </div>
          <h1>
            {study ? study.title : overview ? "أبحاث التخريج" : "اختر بحثًا"}
          </h1>
          <p>
            {study && overview
              ? "افتح مدارًا لاستعراض طرقه، أو انتقل إلى أدوات الحديث كاملةً."
              : space.hint}
          </p>
          {last && (
            <Link
              className="ws-resume"
              href={`/madar/${last.madar}#${last.tool}`}
            >
              <History size={16} />
              متابعة آخر جلسة · {lastTool} · مدار {last.madar}
              <ChevronLeft size={15} />
            </Link>
          )}
        </div>
        <div className="ws-totals">
          {[
            [items.length, study ? "مدارات" : "أحاديث"],
            [count, "طرق"],
            [texts, "طرق بنص"],
          ].map(([n, l]) => (
            <div key={l}>
              <strong>{n}</strong>
              {l}
            </div>
          ))}
        </div>
      </section>
      {overview && study ? (
        <div className="ws-quick">
          {[
            ["/critics", "موسوعة النقاد"],
            ["/patterns", "الأنماط"],
            ["/assistant", "المساعد البحثي"],
            ["audit", "تدقيق الحديث"],
            ["report", "إعداد التقرير العلمي"],
          ].map(([url, label]) => (
            <Link key={url} href={destination(url, study.id)}>
              {label} <ArrowLeft size={14} />
            </Link>
          ))}
        </div>
      ) : (
        <div className="ws-quick">
          {links
            .filter((l) => l.url !== "/")
            .map((l) => (
              <Link key={l.url} href={l.url}>
                {l.label}
                <ArrowLeft size={14} />
              </Link>
            ))}
          {overview && (
            <>
              <Link href="/assistant">
                المساعد البحثي <ArrowLeft size={14} />
              </Link>
              <Link href="/critics">
                موسوعة النقاد <ArrowLeft size={14} />
              </Link>
            </>
          )}
        </div>
      )}
      {!overview && (
        <div className="ws-tools">
          <b>أدوات المدار</b>
          {space.tools.map(([id, name]) => (
            <button
              key={id}
              aria-pressed={id === tool}
              onClick={() => pick(id)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <div className="ws-list-head">
        <h2 className="ws-title">
          {study ? "المدارات" : "الأحاديث"} · {visible.length}
        </h2>
        <label className="ws-find">
          <Search size={17} />
          <input
            aria-label={study ? "تصفية المدارات" : "تصفية الأحاديث"}
            type="search"
            placeholder={study ? "ابحث في المدارات…" : "ابحث في الأحاديث…"}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      <div className="ws-list">
        {visible.map((i) => {
          const url = study
            ? "/madar/" + i.id + "#" + tool
            : "/hadith/" +
              i.id +
              (overview ? "" : "?space=" + space.id + "&tool=" + tool);
          return (
            <article className="card ws-item" key={i.id}>
              <Link href={url}>
                <div className="ws-item-top">
                  <small>
                    {study ? "مدار" : "حديث"} {i.id}
                    {i.parent ? " · فرع من " + i.parent : ""}
                  </small>
                  <ChevronLeft size={18} />
                </div>
                <h3 className="nass">{i.title}</h3>
                {i.intro && <p>{i.intro}</p>}
                <div className="ws-chips">
                  {i.madars != null && (
                    <span className="chip chip-info">
                      <GitFork />
                      {i.madars} مدارات
                    </span>
                  )}
                  <span className="chip">
                    <Route />
                    {i.routes} طرق
                  </span>
                  <span className="chip chip-accent">
                    <FileCheck2 />
                    {i.with_text} بنص
                  </span>
                </div>
                {i.verdict && (
                  <p className="ws-verdict">حكم الباحث · {i.verdict}</p>
                )}
                <span className="ws-open">
                  {study
                    ? "فتح " + space.tools.find(([id]) => id === tool)?.[1]
                    : "اختيار المدار"}{" "}
                  <ArrowLeft size={15} />
                </span>
              </Link>
              {overview && (
                <div className="ws-short">
                  {(study
                    ? [
                        ["tree", "الشجرة"],
                        ["matrix", "المصفوفة"],
                        ["simulation", "اختبار المتانة"],
                        ["ilal-notes", "الدفتر"],
                      ]
                    : [
                        ["audit", "التدقيق العلمي"],
                        ["report", "التقرير العلمي"],
                      ]
                  ).map(([id, label]) => (
                    <Link
                      key={id}
                      href={
                        study
                          ? "/madar/" + i.id + "#" + id
                          : "/hadith/" + i.id + "/" + id
                      }
                    >
                      {label}
                    </Link>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {!visible.length && (
        <p className="card">
          {query
            ? "لم نجد نتائج مطابقة. جرّب اسمًا أقصر."
            : study
              ? "لا توجد مدارات مسجّلة لهذا الحديث بعد."
              : "لا توجد أحاديث مفهرسة بعد."}
        </p>
      )}
    </div>
  );
}
