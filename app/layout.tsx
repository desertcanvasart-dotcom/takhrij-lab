import UniversalSearch from "./UniversalSearch";
import "./research52.css";
import "./globals.css";
import "./workspaces.css";
import {Suspense} from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { BookOpenText } from "lucide-react";
import Nav from "./nav";
import RawiPanel from "./rawi-panel";
import { ModeToggle, modeScript } from "./mode";
import "./overview.css";

export const metadata: Metadata = { title: "مختبر التخريج" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-mode="simple" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: modeScript }} />
        <link rel="preload" href="/fonts/ThmanyahSerifDisplay-Regular.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/ThmanyahSerifDisplay-Bold.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body>
        <a href="#content" className="ws-skip">انتقل إلى المحتوى</a>
        <header className="border-b border-[var(--line)] bg-white">
          <div className="mx-auto max-w-6xl px-5 pt-4 pb-3 flex items-center gap-3">
            <Link href="/" className="flex items-center gap-3">
              <span className="icon-box" style={{ width: 42, height: 42, borderRadius: 12 }}><BookOpenText style={{ width: 22, height: 22 }} /></span>
              <span>
                <span className="block text-2xl font-bold text-[var(--accent)] leading-tight">مختبر التخريج</span>
                <span className="site-sub block text-xs text-[var(--muted)] mt-1.5">جمع الطرق ودراسة الأسانيد — الأداة تعرض والحكم للباحث</span>
              </span>
            </Link>
            <UniversalSearch/><div className="ws-utils ms-auto"><Link href="/search">بحث</Link><Link href="/library">المكتبة</Link><Link href="/patterns">الأنماط</Link></div><ModeToggle /><span className="beta-tag">تجريبية</span>
          </div>
        </header>
        <Suspense fallback={null}><Nav /></Suspense>
        <main id="content" className="ws-main mx-auto max-w-6xl px-5 py-7">{children}</main>
        <RawiPanel />
      </body>
    </html>
  );
}
