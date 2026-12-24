import { Suspense } from "react";
import { requireActiveAdmin } from "@/lib/auth";
import { getActiveOpenElection } from "@/lib/data/admin-repository";
import { AdminShell } from "@/components/layout/admin-shell";

async function AdminShellLoader({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [admin, active] = await Promise.all([
    requireActiveAdmin(),
    getActiveOpenElection(),
  ]);

  return (
    <AdminShell
      admin={admin}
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
