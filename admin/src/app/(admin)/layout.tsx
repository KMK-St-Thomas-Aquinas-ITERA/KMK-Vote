import { Suspense } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="app-shell"><Suspense fallback={<div className="sidebar" aria-hidden="true" />}><Sidebar /></Suspense><div className="main-shell"><Suspense fallback={<header className="topbar" aria-hidden="true" />}><Topbar /></Suspense><main className="content">{children}</main></div></div>;
}
