"use client";

import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { ElectionBadge } from "./ui";
import type { ElectionStatus } from "@/lib/voting/types";

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-[10px] font-serif text-lg font-medium ${inverted ? "bg-surface text-brand" : "bg-brand text-surface"}`}
        aria-hidden
      >
        S
      </span>
      <span className="leading-tight">
        <span className={`block font-serif text-[17px] font-medium ${inverted ? "text-surface" : "text-ink"}`}>
          SORA KMK
        </span>
        <span className={`block text-xs ${inverted ? "text-surface/80" : "text-ink-2"}`}>Bilik suara</span>
      </span>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="px-6 pb-8 pt-4 text-center text-xs text-ink-3">
      © 2026 · IMTEK KMK St. Thomas Aquinas ITERA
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
      <header className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 w-full max-w-xl items-center justify-between gap-3 px-5 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            {status && <ElectionBadge status={status} />}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex h-9 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium text-ink-2 transition-colors hover:bg-sunken hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                aria-label="Keluar"
                title="Keluar"
              >
                <LogOut className="size-4" strokeWidth={1.5} aria-hidden />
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
