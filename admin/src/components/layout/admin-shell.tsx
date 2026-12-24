"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { AdminSession } from "@/lib/domain/types";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

export type ActiveElectionSummary = {
  id: string;
  name: string;
} | null;

export function AdminShell({
  admin,
  activeElection,
  children,
}: Readonly<{
  admin: AdminSession;
  activeElection: ActiveElectionSummary;
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const mobileNavOpen = openForPath === pathname;

  useEffect(() => {
    if (!mobileNavOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenForPath(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${mobileNavOpen ? "is-open" : ""}`.trim()}
        aria-hidden="true"
        onClick={() => setOpenForPath(null)}
      />
      <Sidebar
        admin={admin}
        isOpen={mobileNavOpen}
        onClose={() => setOpenForPath(null)}
      />
      <div className="main-shell">
        <Topbar
          activeElection={activeElection}
          onMenuClick={() => setOpenForPath(pathname)}
        />
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
