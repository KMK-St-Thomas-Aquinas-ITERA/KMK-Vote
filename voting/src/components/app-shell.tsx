"use client";

import type { ReactNode } from "react";
import { ArrowUpRight, LogOut } from "lucide-react";
import type { ElectionStatus } from "@/lib/voting/types";

export function Logo({ showSubtext = false }: { showSubtext?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo merpati SORA KMK */}
      <img
        src="/sora/sora-icon.png"
        alt="Logo Sora"
        width={36}
        height={36}
        className="size-9 shrink-0 object-contain"
      />
      <div className="flex min-w-0 items-baseline gap-2">
        <span className="text-lg font-semibold tracking-[-0.02em] text-ink">Sora</span>
        {showSubtext && (
          <span className="hidden truncate font-mono text-[11px] font-medium text-ink-3 sm:inline">
            KMK ITERA
          </span>
        )}
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="px-5 py-6 text-center text-xs text-ink-3 sm:px-6">
      © 2026 · Sora · KMK St. Thomas Aquinas ITERA
    </footer>
  );
}

export function AppShell({
  onSignOut,
  progress,
  showKmkLink = false,
  narrow = false,
  wide = false,
  children,
  bottomBar,
}: {
  status?: ElectionStatus;
  onSignOut?: () => void;
  /** Progress bar horizontal minimalis gaya Opelia untuk surat suara */
  progress?: { current: number; total: number };
  showKmkLink?: boolean;
  narrow?: boolean;
  wide?: boolean;
  children: ReactNode;
  bottomBar?: ReactNode;
}) {
  const widthClass = wide ? "max-w-3xl" : narrow ? "max-w-lg" : "max-w-xl";
  const pct =
    progress && progress.total > 0
      ? Math.max(6, Math.min(100, Math.round((progress.current / progress.total) * 100)))
      : 0;

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="sticky top-0 z-10 bg-canvas/95 backdrop-blur-xs">
        <div
          className={`mx-auto flex h-16 w-full items-center justify-between gap-3 px-5 sm:px-6 ${widthClass}`}
        >
          <Logo showSubtext />
          <div className="flex shrink-0 items-center gap-2">
            {showKmkLink && (
              <a
                href="https://kmk.ukm.itera.ac.id/"
                className="inline-flex h-9 items-center gap-1 rounded-tag px-2.5 text-xs font-medium text-ink-2 transition-colors hover:bg-surface-warm hover:text-ink"
              >
                <span>Web KMK</span>
                <ArrowUpRight className="size-3.5" strokeWidth={1.75} aria-hidden />
              </a>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-tag px-2.5 text-xs font-medium text-ink-2 transition-colors hover:bg-surface-warm hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-ink"
                aria-label="Keluar"
                title="Keluar"
              >
                <LogOut className="size-4" strokeWidth={1.75} aria-hidden />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            )}
          </div>
        </div>
        {progress && progress.total > 0 && (
          <div
            className={`mx-auto w-full px-5 pb-3 sm:px-6 ${widthClass}`}
            aria-label={`Progres pemilihan ${progress.current} dari ${progress.total}`}
          >
            <div className="h-2 w-full overflow-hidden rounded-full bg-sunken">
              <div
                className="h-full rounded-full bg-coral transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
      </header>
      <main
        className={`sora-enter mx-auto flex w-full flex-1 flex-col gap-6 px-5 py-6 sm:px-6 sm:py-8 ${widthClass}`}
      >
        {children}
      </main>
      {!bottomBar && <Footer />}
      {bottomBar}
    </div>
  );
}
