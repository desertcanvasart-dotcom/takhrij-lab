import type { LucideIcon } from "lucide-react";

type Tone = "accent" | "warn" | "info" | "rose";
const TONE: Record<Tone, [string, string]> = {
  accent: ["var(--accent-bg)", "var(--accent)"],
  warn: ["var(--warn-bg)", "var(--warn)"],
  info: ["var(--info-bg)", "var(--info)"],
  rose: ["var(--rose-bg)", "var(--rose)"],
};

export function IconBox({ icon: Icon, tone = "accent" }: { icon: LucideIcon; tone?: Tone }) {
  const [bg, fg] = TONE[tone];
  return <span className="icon-box" style={{ ["--box-bg" as string]: bg, ["--box-fg" as string]: fg }}><Icon /></span>;
}

export function Section({ id, icon, tone, title, count, children }:
  { id?: string; icon: LucideIcon; tone?: Tone; title: React.ReactNode; count?: number; children?: React.ReactNode }) {
  return (
    <h2 id={id} className="sec">
      <IconBox icon={icon} tone={tone} />
      <span>{title}</span>
      {count !== undefined && <span className="chip">{count}</span>}
      {children}
    </h2>
  );
}

export function Stat({ icon, tone, value, label }: { icon: LucideIcon; tone?: Tone; value: React.ReactNode; label: string }) {
  return (
    <div className="stat">
      <IconBox icon={icon} tone={tone} />
      <div className="leading-tight"><b>{value}</b><div className="text-xs text-[var(--muted)]">{label}</div></div>
    </div>
  );
}

export function PageTitle({ icon, tone, title, sub }: { icon: LucideIcon; tone?: Tone; title: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 mb-5">
      <span className="mt-1"><IconBox icon={icon} tone={tone} /></span>
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {sub && <div className="text-sm text-[var(--muted)] mt-1">{sub}</div>}
      </div>
    </div>
  );
}

export const statusChip = (s: string | null) => (s === "موقوف" ? "chip chip-warn" : s === "مرفوع" ? "chip chip-accent" : "chip");

export function gradeChip(g: string | null | undefined) {
  if (!g) return "chip";
  if (/صحاب|ثقه|امام|حافظ/.test(g)) return "chip chip-accent";
  if (/صدوق|لا باس/.test(g)) return "chip chip-info";
  if (/مقبول|مستور/.test(g)) return "chip chip-warn";
  return "chip chip-rose";
}
