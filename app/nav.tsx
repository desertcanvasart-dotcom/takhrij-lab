"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { icons } from "./spaceIcons";
import { spaces } from "./spaces";

export default function Nav() {
  const path = usePathname(),
    params = useSearchParams();
  if (path.startsWith("/madar/")) return null;
  const home = path === "/" || /^\/hadith\/\d+$/.test(path);
  const active = home
    ? params.get("space") || "overview"
    : path.endsWith("/report")
      ? "book"
      : path.endsWith("/audit") || path === "/settings"
        ? "review"
        : /^\/(rawi|narrator|critics)/.test(path)
          ? "people"
          : /^\/(patterns|assistant)/.test(path)
            ? "help"
            : path.startsWith("/search")
              ? "chains"
              : path.startsWith("/library") || path.startsWith("/corpus")
                ? "texts"
                : "overview";
  const base = home ? path : path.match(/^\/hadith\/\d+/)?.[0] || "/";
  return (
    <nav aria-label="مساحات البحث" className="ws-global">
      <div>
        {spaces.map((space, i) => {
          const Icon = icons[i];
          return (
            <Link
              key={space.id}
              href={base + (i ? "?space=" + space.id : "")}
              aria-current={space.id === active ? "page" : undefined}
            >
              <Icon size={17} />
              {space.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
