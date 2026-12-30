import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";
import { BookOpenText } from "lucide-react";
import Nav from "./nav";
import RawiPanel from "./rawi-panel";

export const metadata: Metadata = { title: "مختبر التخريج" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <header className="border-b border-[var(--line)] bg-white">
          <div className="mx-auto max-w-6xl px-5 pt-4 pb-3 flex items-center gap-3">
            <Link href="/" className="flex items-center gap-3">
              <span className="icon-box" style={{ width: 42, height: 42, borderRadius: 12 }}><BookOpenText style={{ width: 22, height: 22 }} /></span>
              <span>
                <span className="block text-2xl font-bold text-[var(--accent)] leading-tight">مختبر التخريج</span>
                <span className="block text-xs text-[var(--muted)]">جمع الطرق ودراسة الأسانيد — الأداة تعرض والحكم للباحث</span>
              </span>
            </Link>
            <span className="ms-auto chip chip-warn">نسخة تجريبية</span>
          </div>
        </header>
        <nav className="border-b border-[var(--line)] bg-white/90 backdrop-blur sticky top-0 z-10">
          <div className="mx-auto max-w-6xl px-5 py-1.5 flex gap-1 text-sm text-[var(--muted)] overflow-x-auto">
            <Nav />
          </div>
        </nav>
        <main className="mx-auto max-w-6xl px-5 py-7">{children}</main>
        <RawiPanel />
      </body>
    </html>
  );
}
