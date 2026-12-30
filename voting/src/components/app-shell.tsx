"use client";

import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { ElectionBadge } from "./ui";
import type { ElectionStatus } from "@/lib/voting/types";

export function Logo({ subtitle = "SORA · Pemira ITERA" }: { subtitle?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo resmi KMK St. Thomas Aquinas ITERA di /sora/logo-kmk.png */}
      <img
        src="/sora/logo-kmk.png"
        alt="Logo KMK St. Thomas Aquinas ITERA"
        width={44}
        height={44}
        className="size-9 shrink-0 object-contain sm:size-11"
      />
      <span
        className="h-8 w-0.5 shrink-0 rounded-full bg-gradient-to-b from-coral/85 via-coral to-coral/55 sm:h-10"
        aria-hidden
      />
      <div className="min-w-0 leading-tight">
        <span className="block truncate font-serif text-sm font-bold text-ink sm:text-base">
          KMK St. Thomas Aquinas
        </span>
        <span className="my-0.5 block h-0.5 w-16 rounded-full bg-coral sm:w-20" aria-hidden />
        <span className="block truncate text-[11px] font-bold text-ink-2 sm:text-xs">
          {subtitle}
        </span>
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line px-5 py-5 text-center text-xs text-ink-3 sm:px-6">
      © 2026 · Divisi Implementasi Teknologi · KMK St. Thomas Aquinas ITERA
    </footer>
  );
}

export function AppShell({
  status,
  onSignOut,
  children,
  bottomBar,
}: {
  status?: ElectionStatus;
  onSignOut?: () => void;
  children: ReactNode;
  bottomBar?: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-gradient-to-r from-header to-header-end/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 w-full max-w-2xl items-center justify-between gap-3 px-5 sm:h-[70px] sm:px-6">
          <Logo />
          <div className="flex shrink-0 items-center gap-2">
            {status && (
              <span className="hidden sm:inline-flex">
                <ElectionBadge status={status} />
              </span>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex h-9 items-center gap-1.5 rounded-control px-2.5 text-xs font-bold text-ink transition-colors hover:bg-gold/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-ink"
                aria-label="Keluar"
                title="Keluar"
              >
                <LogOut className="size-4" strokeWidth={1.75} aria-hidden />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="sora-enter mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
      <Footer />
      {bottomBar}
    </div>
  );
}
