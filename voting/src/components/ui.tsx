import type { ButtonHTMLAttributes, ReactNode } from "react";
import { AlertTriangle, CircleAlert, CircleCheck, Info, LoaderCircle } from "lucide-react";
import type { ElectionStatus, VoterStatus } from "@/lib/voting/types";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "coral" | "secondary" | "ghost";
  loading?: boolean;
};

const buttonStyles = {
  primary:
    "border-2 border-ink border-b-[4px] border-b-brand-deep bg-ink text-canvas hover:bg-brand-hover active:translate-y-[1px] active:border-b-[3px]",
  coral:
    "border-2 border-coral-ink border-b-[4px] border-b-coral-deep bg-coral-ink text-white hover:bg-coral-hover active:translate-y-[1px] active:border-b-[3px]",
  secondary:
    "border-2 border-ink border-b-[4px] border-b-ink bg-surface text-ink hover:bg-surface-warm active:translate-y-[1px] active:border-b-[3px]",
  ghost:
    "border border-transparent bg-transparent text-ink-2 hover:bg-surface-warm hover:text-ink",
};

export function Button({
  variant = "primary",
  loading,
  className = "",
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex min-h-12 cursor-pointer items-center justify-center gap-2.5 rounded-control px-5 text-sm font-semibold tracking-wide transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-ink disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0 ${buttonStyles[variant]} ${className}`}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" strokeWidth={1.75} aria-hidden />}
      {children}
    </button>
  );
}

export function Card({
  children,
  className = "",
  framed = false,
  accent = false,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  framed?: boolean;
  /** Kompatibilitas dengan caller lama — memetakan ke bingkai tegas bila aktif */
  accent?: boolean;
  as?: "section" | "div";
}) {
  const borderStyle =
    framed || accent
      ? "border-2 border-ink bg-surface"
      : "border-[1.5px] border-line bg-surface";

  return (
    <Tag className={`rounded-card p-6 ${borderStyle} ${className}`}>
      {children}
    </Tag>
  );
}

export type MascotKind = "welcome" | "success" | "denied" | "waiting" | "about" | "not-found";

const MASCOT_META: Record<MascotKind, { src: string; alt: string }> = {
  welcome: { src: "/sora/mascot-welcome.svg", alt: "Maskot merpati Sora membawa surat suara" },
  success: { src: "/sora/mascot-success.svg", alt: "Maskot merpati Sora merayakan suara masuk" },
  denied: { src: "/sora/mascot-denied.svg", alt: "Maskot merpati Sora memeriksa data pemilih" },
  waiting: { src: "/sora/mascot-waiting.svg", alt: "Maskot merpati Sora menunggu di jam pasir" },
  about: { src: "/sora/mascot-about.svg", alt: "Maskot merpati Sora memasukkan surat suara ke kotak suara" },
  "not-found": { src: "/sora/mascot-not-found.svg", alt: "Maskot merpati Sora meminta maaf karena halaman tidak ditemukan" },
};

export function Mascot({
  kind,
  size = 148,
  className = "",
}: {
  kind: MascotKind;
  size?: number;
  className?: string;
}) {
  const { src, alt } = MASCOT_META[kind];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- ilustrasi maskot lokal di /sora/
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`mx-auto shrink-0 object-contain select-none ${className}`}
    />
  );
}

const bannerStyles = {
  info: ["bg-surface-warm text-ink border-line", Info, "text-gold-ink"],
  warning: ["bg-closed-bg text-ink border-closed-text/20", AlertTriangle, "text-closed-text"],
  error: ["bg-danger-bg text-ink border-danger/25", CircleAlert, "text-danger"],
  success: ["bg-open-bg text-ink border-open-text/20", CircleCheck, "text-open-text"],
} as const;

export function Banner({ tone = "info", children }: { tone?: keyof typeof bannerStyles; children: ReactNode }) {
  const [box, Icon, iconColor] = bannerStyles[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-control border-[1.5px] px-4 py-3 text-sm leading-relaxed ${box}`}
    >
      <Icon className={`mt-0.5 size-4 shrink-0 ${iconColor}`} strokeWidth={1.75} aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function StatusSeal({ label, className }: { label: string; className: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${className}`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

const electionStatusMap: Record<ElectionStatus, [string, string]> = {
  DRAFT: ["Persiapan", "bg-draft-bg text-draft-text"],
  OPEN: ["Berlangsung", "bg-open-bg text-open-text"],
  CLOSED: ["Selesai", "bg-closed-bg text-closed-text"],
  LOCKED: ["Arsip", "bg-locked-bg text-locked-text"],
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

export function PageIntro({
  eyebrow,
  title,
  centered = false,
  children,
}: {
  eyebrow?: string;
  title: string;
  centered?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-2 ${centered ? "items-center text-center" : ""}`}>
      {eyebrow && (
        <p className="font-mono text-xs font-medium text-ink-3 tabular-nums wrap-anywhere">
          {eyebrow}
        </p>
      )}
      <h1 className="text-balance text-[26px] font-semibold leading-snug tracking-[-0.02em] text-ink sm:text-[30px] wrap-anywhere">
        {title}
      </h1>
      {children && (
        <p className={`text-sm leading-relaxed text-ink-2 wrap-anywhere ${centered ? "max-w-md" : ""}`}>
          {children}
        </p>
      )}
    </div>
  );
}

export function CardTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="min-w-0 text-base font-semibold leading-snug text-ink wrap-anywhere">{children}</h2>
      {aside}
    </div>
  );
}

export function Spinner({ label = "Memuat" }: { label?: string }) {
  return (
    <div
      className="sora-enter flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center"
      role="status"
    >
      <Mascot kind="waiting" size={120} />
      <span className="font-mono text-xs font-medium tracking-[0.14em] text-ink-3 uppercase">
        {label}
      </span>
    </div>
  );
}
