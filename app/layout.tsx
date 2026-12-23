import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "مختبر التخريج" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <header className="border-b border-[var(--line)] bg-white">
          <div className="mx-auto max-w-6xl px-5 py-3 flex items-center gap-6">
            <Link href="/" className="font-bold text-[var(--accent)]">مختبر التخريج</Link>
            <nav className="flex gap-5 text-sm text-[var(--muted)]">
              <Link href="/">الأحاديث</Link>
              <Link href="/search">البحث عن الطرق</Link>
              <Link href="/library">المكتبة</Link>
              <Link href="/settings">إعدادات المسائل الخلافية</Link>
            </nav>
            <span className="ms-auto text-xs text-[var(--muted)]">نسخة تجريبية — الأداة تعرض والحكم للباحث</span>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-6">{children}</main>
      </body>
    </html>
  );
}
