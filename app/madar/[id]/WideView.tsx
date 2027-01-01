"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Search,
} from "lucide-react";
import { norm } from "@/lib/arabic";
import { zoomStep, viewport } from "@/lib/viewer";

type Person = { id: number; name: string; count: number };
type Props = {
  tree?: boolean;
  children: ReactNode;
  actions: ReactNode;
  people: Person[];
  selected: number | null;
  onSelect: (id: number | null) => void;
  size?: [number, number];
};
export default function WideView({
  tree = false,
  children,
  actions,
  people,
  selected,
  onSelect,
  size,
}: Props) {
  const panel = useRef<HTMLDivElement>(null),
    box = useRef<HTMLDivElement>(null),
    thumb = useRef<HTMLSpanElement>(null);
  const [full, expand] = useState(false),
    [scale, zoom] = useState(1),
    [fit, toggle] = useState(false),
    [query, search] = useState("");
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const positioned = useRef(false);
  const label = tree ? "شجرة الطرق" : "مصفوفة الأسانيد";
  const match = norm(query);
  const found = match ? people.filter((p) => norm(p.name).includes(match)) : [];
  const active = people.find((p) => p.id === selected);
  const width = size?.[0],
    height = size?.[1];
  useEffect(() => {
    if (!full) return;
    const original = document.body.style.overflow;
    const container = panel.current?.closest(".viewer51");
    const outside: HTMLElement[] = [];
    for (
      let node = container;
      node?.parentElement && node.parentElement !== document.body;
      node = node.parentElement
    ) {
      for (const sibling of node.parentElement.children) {
        if (
          sibling !== node &&
          sibling instanceof HTMLElement &&
          !sibling.inert &&
          !sibling.contains(document.querySelector(".rawi-panel"))
        ) {
          sibling.inert = true;
          outside.push(sibling);
        }
      }
    }
    document.body.style.overflow = "hidden";
    const close = () => expand(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".rawi-panel")) close();
    };
    window.addEventListener("hashchange", close);
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = original;
      outside.forEach((node) => {
        node.inert = false;
      });
      window.removeEventListener("hashchange", close);
      window.removeEventListener("keydown", escape);
    };
  }, [full]);
  useEffect(() => {
    const el = panel.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    function update() {
      if (!el || !el.clientWidth) return;
      if (width && !positioned.current) {
        const start = el.querySelector("[data-person]");
        if (start) {
          positioned.current = true;
          el.scrollTop +=
            start.getBoundingClientRect().top -
            el.getBoundingClientRect().top -
            el.clientHeight / 2;
        }
      }
      if (fit && width) zoom(Math.min(1, el.clientWidth / width));
      if (!thumb.current) return;
      const x = viewport(-el.scrollLeft, el.clientWidth, el.scrollWidth),
        y = viewport(el.scrollTop, el.clientHeight, el.scrollHeight);
      Object.assign(thumb.current.style, {
        right: x.offset * 100 + "%",
        top: y.offset * 100 + "%",
        width: x.fraction * 100 + "%",
        height: y.fraction * 100 + "%",
      });
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (box.current) observer.observe(box.current);
    el.addEventListener("scroll", update);
    update();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, [width, height, fit, scale, full]);
  function resize(next: number) {
    const el = panel.current;
    if (!el) return;
    const factor = next / scale;
    const left =
        (el.scrollLeft - el.clientWidth / 2) * factor + el.clientWidth / 2,
      top = (el.scrollTop + el.clientHeight / 2) * factor - el.clientHeight / 2;
    toggle(false);
    zoom(next);
    requestAnimationFrame(() => {
      el.scrollLeft = left;
      el.scrollTop = top;
    });
  }
  function move(end: boolean) {
    if (fit) {
      toggle(false);
      zoom(1);
    }
    requestAnimationFrame(() => {
      const el = panel.current;
      if (el) {
        el.scrollLeft = end ? -el.scrollWidth : 0;
        el.focus({ preventScroll: true });
      }
    });
  }
  useEffect(() => {
    const event = tree ? "tree:narrator" : "matrix:narrator";
    function receive(e: Event) {
      locate((e as CustomEvent<number>).detail);
    }
    window.addEventListener(event, receive);
    return () => window.removeEventListener(event, receive);
  });
  function send(id: number) {
    const target = tree ? "matrix" : "tree";
    window.dispatchEvent(new CustomEvent(target + ":narrator", { detail: id }));
    location.hash = target;
  }
  function locate(id: number | null) {
    search("");
    onSelect(id);
    if (id !== null) {
      if (scale < 0.8) {
        toggle(false);
        zoom(1);
      }
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const el = panel.current,
            item = el?.querySelector('[data-person="' + id + '"]');
          if (!el || !item) return;
          const area = el.getBoundingClientRect(),
            rect = item.getBoundingClientRect();
          const fixed = el.querySelector("thead th")?.getBoundingClientRect();
          el.scrollTop +=
            rect.top -
            area.top +
            (rect.height - area.height - (fixed?.height ?? 0)) / 2;
          el.scrollLeft +=
            rect.left -
            area.left +
            (rect.width - area.width + (fixed?.width ?? 0)) / 2;
          if (area.bottom > window.innerHeight || area.top < 0)
            el.scrollIntoView({ block: "center" });
        }),
      );
    }
  }
  return (
    <div
      className={"viewer51" + (full ? " viewer-full" : "")}
      role="group"
      aria-label={label}
    >
      <div className="v-controls">
        <div className="v-bar">
          <button
            className="chip"
            aria-label="تكبير"
            disabled={scale >= 3}
            onClick={() => resize(zoomStep(scale, 1))}
          >
            <ZoomIn />
          </button>
          <button
            className="chip"
            aria-label="الحجم الأصلي"
            title="الحجم الأصلي"
            onClick={() => resize(1)}
          >
            <RotateCcw />
            <bdi>{Math.round(scale * 100)}%</bdi>
          </button>
          <button
            className="chip"
            aria-label="تصغير"
            disabled={scale <= 0.25}
            onClick={() => resize(zoomStep(scale, -1))}
          >
            <ZoomOut />
          </button>
          <button
            className="chip"
            aria-pressed={full}
            onClick={() => expand(!full)}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
            {full ? "خروج" : "ملء الشاشة"}
          </button>
          {tree && (
            <button
              className="chip"
              aria-pressed={fit}
              onClick={() => (fit ? resize(1) : toggle(true))}
            >
              {fit ? "إلغاء الملاءمة" : "ملاءمة العرض"}
            </button>
          )}
          <button className="chip" onClick={() => move(false)}>
            {tree ? "جهة الصحابة" : "أول السند"}
          </button>
          <button className="chip" onClick={() => move(true)}>
            جهة المصادر
          </button>
        </div>
        <div className="v-bar">
          <label className="v-search">
            <Search size={16} />
            <input
              type="search"
              aria-label={"بحث عن راوٍ في " + label}
              placeholder="ابحث عن راوٍ…"
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && found.length === 1)
                  locate(found[0].id);
              }}
            />
          </label>
          {active && (
            <button className="chip" onClick={() => locate(null)}>
              {active.name} · {active.count} طرق ×
            </button>
          )}
          {active && (
            <button
              className="chip chip-accent"
              onClick={() => send(active.id)}
            >
              {tree ? "تصفية المصفوفة بهذا الراوي" : "إبراز الراوي في الشجرة"}
            </button>
          )}
          <small>اسحب للتنقّل</small>
        </div>
        {query.trim() && (
          <div className="v-results" aria-live="polite">
            {found.length
              ? found.map((p) => (
                  <button
                    className="chip"
                    key={p.id}
                    onClick={() => locate(p.id)}
                  >
                    {p.name} · <bdi>#{p.id}</bdi> · {p.count} طرق
                  </button>
                ))
              : "لا يوجد راوٍ مطابق في الطرق المعروضة"}
          </div>
        )}
        {actions}
      </div>
      <div className="v-stage">
        <div
          className="v-scroll"
          ref={panel}
          tabIndex={0}
          role="region"
          aria-label={label}
          onPointerDown={(e) => {
            if (e.pointerType === "touch" || e.button !== 0 || !e.isPrimary)
              return;
            const el = e.currentTarget;
            drag.current = {
              id: e.pointerId,
              x: e.clientX,
              y: e.clientY,
              left: el.scrollLeft,
              top: el.scrollTop,
              moved: false,
            };
          }}
          onDragStart={(e) => e.preventDefault()}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || e.pointerId !== d.id || !e.buttons) return;
            const el = e.currentTarget,
              dx = e.clientX - d.x,
              dy = e.clientY - d.y;
            if (!d.moved && Math.hypot(dx, dy) < 6) return;
            if (!d.moved) {
              el.setPointerCapture(e.pointerId);
              d.moved = true;
            }
            el.scrollLeft = d.left - dx;
            el.scrollTop = d.top - dy;
          }}
          onPointerUp={() => {
            const last = drag.current;
            setTimeout(() => {
              if (last === drag.current) drag.current = null;
            }, 0);
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onClickCapture={(e) => {
            if (drag.current?.moved && e.detail) {
              e.preventDefault();
              e.stopPropagation();
            }
            drag.current = null;
          }}
        >
          <div ref={box} className="v-content" style={{ zoom: scale }}>
            {children}
          </div>
        </div>
        {size && (
          <button
            className="v-map"
            aria-label="خريطة مصغّرة للشجرة"
            title="اضغط للانتقال إلى موضع في الشجرة"
            onClick={(e) => {
              const el = panel.current;
              if (!el) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.detail ? (rect.right - e.clientX) / rect.width : 0.5,
                y = e.detail ? (e.clientY - rect.top) / rect.height : 0.5;
              el.scrollLeft = el.clientWidth / 2 - x * el.scrollWidth;
              el.scrollTop = y * el.scrollHeight - el.clientHeight / 2;
            }}
          >
            <svg
              aria-hidden="true"
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
            >
              <use href="#isnad-drawing" />
            </svg>
            <span ref={thumb} />
          </button>
        )}
      </div>
    </div>
  );
}
