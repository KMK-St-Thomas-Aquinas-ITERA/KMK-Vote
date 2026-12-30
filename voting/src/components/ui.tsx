import type { ButtonHTMLAttributes, ReactNode } from "react";
import { AlertTriangle, CircleAlert, CircleCheck, Info, LoaderCircle } from "lucide-react";
import type { ElectionStatus, VoterStatus } from "@/lib/voting/types";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  loading?: boolean;
};

const buttonStyles = {
  primary:
    "bg-coral-ink text-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-coral-hover",
  secondary:
    "border border-line-strong bg-surface text-ink hover:bg-sunken",
  ghost: "text-ink-2 hover:bg-sunken hover:text-ink",
};

export function Button({ variant = "primary", loading, className = "", children, disabled, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-5 text-sm font-bold transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-ink disabled:cursor-not-allowed disabled:opacity-60 ${buttonStyles[variant]} ${className}`}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" strokeWidth={1.75} aria-hidden />}
      {children}
    </button>
  );
}

export function Card({
  children,
  className = "",
  accent = false,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  accent?: boolean;
  as?: "section" | "div";
}) {
  return (
    <Tag
      className={`paper-card rounded-card border border-line bg-surface p-6 ${accent ? "border-t-[3px] border-t-coral" : ""} ${className}`}
    >
      {children}
    </Tag>
  );
}

const bannerStyles = {
  info: ["bg-sunken/80 text-ink border-line", Info, "text-ink-2"],
  warning: ["bg-closed-bg text-ink border-closed-text/15", AlertTriangle, "text-closed-text"],
  error: ["bg-danger-bg text-ink border-danger/20", CircleAlert, "text-danger"],
  success: ["bg-open-bg text-ink border-open-text/15", CircleCheck, "text-open-text"],
} as const;

export function Banner({ tone = "info", children }: { tone?: keyof typeof bannerStyles; children: ReactNode }) {
  const [box, Icon, iconColor] = bannerStyles[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-control border px-4 py-3 text-sm leading-relaxed ${box}`}
    >
      <Icon className={`mt-0.5 size-4 shrink-0 ${iconColor}`} strokeWidth={1.75} aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function StatusSeal({ label, className }: { label: string; className: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-tag px-2.5 py-1 text-xs font-bold ${className}`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

const electionStatusMap: Record<ElectionStatus, [string, string]> = {
  DRAFT: ["Persiapan", "bg-draft-bg text-draft-text"],
  OPEN: ["Sedang berlangsung", "bg-open-bg text-open-text"],
  CLOSED: ["Selesai", "bg-closed-bg text-closed-text"],
  LOCKED: ["Diarsipkan", "bg-locked-bg text-locked-text"],
};

export function ElectionBadge({ status }: { status: ElectionStatus }) {
  const [label, cls] = electionStatusMap[status];
  return <StatusSeal label={label} className={cls} />;
}

const voterStatusMap: Record<VoterStatus, [string, string]> = {
  BELUM_MEMILIH: ["Belum memilih", "bg-open-bg text-open-text"],
  VOTED: ["Sudah memilih", "bg-locked-bg text-locked-text"],
};

export function VoterBadge({ status }: { status: VoterStatus }) {
  const [label, cls] = voterStatusMap[status];
  return <StatusSeal label={label} className={cls} />;
}

export function PageIntro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-bold text-maroon tabular-nums wrap-anywhere">{eyebrow}</p>
      <h1 className="font-serif text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink sm:text-[32px] wrap-anywhere">
        {title}
      </h1>
      <div className="mt-0.5 h-1 w-14 rounded-full bg-coral" aria-hidden />
      {children && <p className="mt-1 text-sm leading-relaxed text-ink-2 wrap-anywhere">{children}</p>}
    </div>
  );
}

export function CardTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="min-w-0 font-serif text-lg font-bold leading-snug text-ink wrap-anywhere">{children}</h2>
      {aside}
    </div>
  );
}

export function Spinner({ label = "Memuat" }: { label?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-2.5 py-24 text-sm text-ink-2" role="status">
      <LoaderCircle className="size-4 animate-spin text-coral-ink" strokeWidth={1.75} aria-hidden />
      <span>{label}</span>
    </div>
  );
}
