import { Suspense } from "react";
import { getActiveOpenElection } from "@/lib/data/mock-repository";
import { AdminShell } from "@/components/layout/admin-shell";

function AdminShellLoader({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const active = getActiveOpenElection();
  return (
    <AdminShell
      activeElection={active ? { id: active.id, name: active.name } : null}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense
      fallback={
        <div className="app-shell">
          <div className="sidebar" aria-hidden="true" />
          <div className="main-shell">
            <header className="topbar" aria-hidden="true" />
            <main className="content">
              <div className="skeleton skeleton-title" />
              <div className="grid-3 section-gap">
                <div className="skeleton skeleton-card" />
                <div className="skeleton skeleton-card" />
                <div className="skeleton skeleton-card" />
              </div>
            </main>
          </div>
        </div>
      }
    >
      <AdminShellLoader>{children}</AdminShellLoader>
    </Suspense>
  );
}
