import type { ButtonHTMLAttributes, ReactNode } from "react";
import { AlertTriangle, CircleAlert, CircleCheck, Info, LoaderCircle } from "lucide-react";
import type { ElectionStatus, VoterStatus } from "@/lib/voting/types";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  loading?: boolean;
};

const buttonStyles = {
  primary: "bg-brand text-surface hover:bg-brand-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-sunken",
  ghost: "text-brand hover:bg-sunken",
};

export function Button({ variant = "primary", loading, className = "", children, disabled, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60 ${buttonStyles[variant]} ${className}`}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Card({ children, className = "", as: Tag = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" }) {
  return <Tag className={`rounded-card border border-line bg-surface px-4 py-6 ${className}`}>{children}</Tag>;
}

const bannerStyles = {
  info: ["bg-sunken text-ink", Info, "text-ink-2"],
  warning: ["bg-closed-bg text-ink", AlertTriangle, "text-closed-text"],
  error: ["bg-danger-bg text-ink", CircleAlert, "text-danger"],
  success: ["bg-open-bg text-ink", CircleCheck, "text-open-text"],
} as const;

export function Banner({ tone = "info", children }: { tone?: keyof typeof bannerStyles; children: ReactNode }) {
  const [box, Icon, iconColor] = bannerStyles[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex gap-3 rounded-control px-4 py-3 text-sm leading-relaxed ${box}`}>
      <Icon className={`mt-0.5 size-[18px] shrink-0 ${iconColor}`} aria-hidden />
      <div>{children}</div>
    </div>
  );
}

function Pill({ label, className }: { label: string; className: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide ${className}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

const electionPill: Record<ElectionStatus, string> = {
  DRAFT: "bg-draft-bg text-draft-text",
  OPEN: "bg-open-bg text-open-text",
  CLOSED: "bg-closed-bg text-closed-text",
  LOCKED: "bg-locked-bg text-locked-text",
};

export function ElectionBadge({ status }: { status: ElectionStatus }) {
  return <Pill label={status} className={electionPill[status]} />;
}

const voterPill: Record<VoterStatus, [string, string]> = {
  BELUM_MEMILIH: ["BELUM MEMILIH", "bg-open-bg text-open-text"],
  VOTED: ["SUDAH MEMILIH", "bg-locked-bg text-locked-text"],
};

export function VoterBadge({ status }: { status: VoterStatus }) {
  const [label, cls] = voterPill[status];
  return <Pill label={label} className={cls} />;
}

export function PageIntro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-ink-2 wrap-anywhere">{eyebrow}</p>
      <h1 className="font-serif text-[28px] leading-snug text-ink wrap-anywhere">{title}</h1>
      {children && <p className="text-sm leading-relaxed text-ink-2 wrap-anywhere">{children}</p>}
    </div>
  );
}

export function CardTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="min-w-0 font-serif text-lg text-ink wrap-anywhere">{children}</h2>
      {aside}
    </div>
  );
}

export function Spinner({ label = "Memuat…" }: { label?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-2 py-24 text-sm text-ink-2" role="status">
      <LoaderCircle className="size-5 animate-spin text-brand" aria-hidden />
      {label}
    </div>
  );
}
