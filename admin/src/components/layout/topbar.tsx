"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import { sidebarItems } from "@/lib/navigation";
import { routes } from "@/lib/routes";
import type { ActiveElectionSummary } from "./admin-shell";
import { ThemeToggle } from "./theme-toggle";

function resolveContextLabel(pathname: string): string {
  const matched = sidebarItems.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  if (!matched) return "Panel Admin";
  if (pathname === routes.periode.baru) return "Periode / Baru";
  if (pathname === routes.validator.baru) return "Staf & Validator / Tambah";
  if (pathname.endsWith("/dpt")) return "Periode / DPT";
  if (pathname.endsWith("/statistik")) return "Periode / Statistik";
  if (pathname.endsWith("/rekap")) return "Periode / Rekap";
  if (pathname.endsWith("/ekspor")) return "Periode / Ekspor";
  if (pathname.endsWith("/arsip")) return "Periode / Arsip";
  if (pathname.startsWith("/periode/") && pathname !== routes.periode.list) {
    return "Periode / Detail";
  }
  return matched.label;
}

export function Topbar({
  activeElection,
  onMenuClick,
}: {
  activeElection: ActiveElectionSummary;
  onMenuClick: () => void;
}) {
  const pathname = usePathname();
  const contextLabel = resolveContextLabel(pathname);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-button topbar-menu-btn"
          aria-label="Buka menu navigasi"
          onClick={onMenuClick}
        >
          <Menu size={20} aria-hidden="true" />
        </button>
        <span className="topbar-context">{contextLabel}</span>
      </div>

      <div className="topbar-right">
        {activeElection ? (
          <Link
            href={routes.periode.detail(activeElection.id)}
            className="topbar-period topbar-period-open"
            title={`Buka ${activeElection.name}`}
          >
            <span className="status-dot status-dot-open" aria-hidden="true" />
            <span className="topbar-period-name">{activeElection.name}</span>
            <span className="topbar-period-tag">OPEN</span>
          </Link>
        ) : (
          <span className="topbar-period">
            <span className="status-dot" aria-hidden="true" />
            <span>Tidak ada periode OPEN</span>
          </span>
        )}
        <ThemeToggle />
      </div>
    </header>
  );
}
