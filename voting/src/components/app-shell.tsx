"use client";

import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { ElectionBadge } from "./ui";
import { DemoPanel } from "./demo-panel";
import type { ElectionStatus } from "@/lib/voting/types";

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={`grid size-9 place-items-center rounded-[10px] font-serif text-lg ${inverted ? "bg-surface text-brand" : "bg-brand text-surface"}`}
        aria-hidden
      >
        S
      </span>
      <span className="leading-tight">
        <span className={`block font-serif text-lg ${inverted ? "text-surface" : "text-ink"}`}>SORA KMK</span>
        <span className={`block text-xs ${inverted ? "text-surface/80" : "text-ink-2"}`}>Bilik suara</span>
      </span>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="px-4 pb-8 pt-4 text-center text-xs text-ink-3">
      © 2026 · Made by IMTEK KMK ITERA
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
      <header className="sticky top-0 z-10 border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <div className="flex items-center gap-1">
            {status && <ElectionBadge status={status} />}
            {onSignOut && (
              <button
                onClick={onSignOut}
                className="grid size-10 place-items-center rounded-control text-ink-2 hover:bg-sunken hover:text-ink"
                aria-label="Keluar"
                title="Keluar"
              >
                <LogOut className="size-[18px]" aria-hidden />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-6">{children}</main>
      <Footer />
      {bottomBar}
      <DemoPanel />
    </div>
  );
}
