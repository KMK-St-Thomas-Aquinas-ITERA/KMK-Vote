"use client";

import type { ReactNode } from "react";
import { ArrowUpRight, LogOut } from "lucide-react";
import { ElectionBadge } from "./ui";
import type { ElectionStatus } from "@/lib/voting/types";

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo resmi KMK St. Thomas Aquinas ITERA di /sora/logo-kmk.png */}
      <img
        src="/sora/logo-kmk.png"
        alt="Logo KMK St. Thomas Aquinas ITERA"
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-full bg-surface/90 object-contain p-0.5"
      />
      <div className="min-w-0 leading-tight">
        <span className={`block font-serif text-base font-bold sm:text-[17px] ${inverted ? "text-gold" : "text-ink"}`}>
          SORA KMK
        </span>
        <span className="my-0.5 block h-0.5 w-full rounded-full bg-coral" aria-hidden />
        <span className={`block text-[11px] font-bold ${inverted ? "text-surface/85" : "text-ink-2"}`}>
          KMK St. Thomas Aquinas ITERA
        </span>
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line bg-header/70 px-6 py-5 text-center text-xs text-ink-2">
      <div className="mx-auto flex max-w-xl flex-col items-center justify-between gap-2 sm:flex-row">
        <span>© 2026 · KMK St. Thomas Aquinas ITERA</span>
        <a
          href="https://kmk.ukm.itera.ac.id/"
          className="inline-flex items-center gap-1 font-bold text-ink hover:text-coral-ink transition-colors"
        >
          <span>Website utama KMK</span>
          <ArrowUpRight className="size-3.5" strokeWidth={1.75} aria-hidden />
        </a>
      </div>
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
      <header className="sticky top-0 z-10 border-b border-line bg-header/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 w-full max-w-xl items-center justify-between gap-3 px-5 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            {status && <ElectionBadge status={status} />}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex h-9 items-center gap-1.5 rounded-control px-2.5 text-xs font-bold text-ink-2 transition-colors hover:bg-surface/70 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-ink"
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
      <main className="sora-enter mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-5 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
      <Footer />
      {bottomBar}
    </div>
  );
}
