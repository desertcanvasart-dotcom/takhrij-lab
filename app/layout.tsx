import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";
import { BookOpenText, ListTree, Search, Library, SlidersHorizontal } from "lucide-react";

export const metadata: Metadata = { title: "مختبر التخريج" };

const NAV = [
  { href: "/", label: "الأحاديث", icon: ListTree },
  { href: "/search", label: "البحث عن الطرق", icon: Search },
  { href: "/library", label: "المكتبة", icon: Library },
  { href: "/settings", label: "المسائل الخلافية", icon: SlidersHorizontal },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <header className="border-b border-[var(--line)] bg-white/90 backdrop-blur sticky top-0 z-10">
          <div className="mx-auto max-w-6xl px-5 py-2.5 flex items-center gap-5">
            <Link href="/" className="flex items-center gap-2 font-bold text-[var(--accent)]">
              <span className="icon-box"><BookOpenText /></span>
              مختبر التخريج
            </Link>
            <nav className="flex gap-1 text-sm text-[var(--muted)]">
              {NAV.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className="nav-link"><Icon />{label}</Link>
              ))}
            </nav>
            <span className="ms-auto chip chip-warn">نسخة تجريبية — الأداة تعرض والحكم للباحث</span>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-7">{children}</main>
      </body>
    </html>
  );
}
