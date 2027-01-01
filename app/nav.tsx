"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Network, BookOpenCheck, ListTree, BookOpen, Search, Library, SlidersHorizontal, UsersRound } from "lucide-react";

const NAV = [
  { href: "/", label: "الأحاديث", icon: ListTree, match: ["/", "/hadith", "/madar", "/narrator"] },
  { href: "/search", label: "البحث عن الطرق", icon: Search, match: ["/search"] },
  { href: "/assistant", label: "المساعد البحثي", icon: BookOpenCheck, match: ["/assistant"] },
  { href: "/patterns", label: "الأنماط الحديثية", icon: Network, match: ["/patterns"] },
  { href: "/library", label: "المكتبة", icon: Library, match: ["/library", "/corpus"] },
  { href: "/rawi", label: "الرواة", icon: UsersRound, match: ["/rawi"] },
  { href: "/critics", label: "مناهج النقاد", icon: BookOpen, match: ["/critics"] },
  { href: "/settings", label: "المسائل الخلافية", icon: SlidersHorizontal, match: ["/settings"] },
];

export default function Nav() {
  const path = usePathname() || "/";
  return (
    <>
      {NAV.map(({ href, label, icon: Icon, match }) => {
        const active = match.some((m) => (m === "/" ? path === "/" : path.startsWith(m)));
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={"nav-link whitespace-nowrap" + (active ? " nav-active" : "")}><Icon />{label}</Link>
        );
      })}
    </>
  );
}
