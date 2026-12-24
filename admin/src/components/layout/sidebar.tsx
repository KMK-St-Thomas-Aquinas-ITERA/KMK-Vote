"use client";

import Link from "next/link";
import { LogOut, Sprout, X } from "lucide-react";
import { usePathname } from "next/navigation";
import type { AdminSession } from "@/lib/domain/types";
import { sidebarItems } from "@/lib/navigation";
import { signOutAction } from "@/lib/auth-actions";

export function Sidebar({
  admin,
  isOpen = false,
  onClose,
}: {
  admin: AdminSession;
  isOpen?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();

  return (
    <aside
      className={`sidebar ${isOpen ? "is-open" : ""}`.trim()}
      aria-label="Navigasi utama"
    >
      <div className="sidebar-head">
        <Link href="/dashboard" className="brand" onClick={onClose}>
          <span className="brand-mark">
            <Sprout size={18} />
          </span>
          <div>
            <strong>SORA</strong>
            <small>KMK ITERA</small>
          </div>
        </Link>
        {onClose && (
          <button
            type="button"
            className="icon-button sidebar-close-btn"
            aria-label="Tutup menu navigasi"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        )}
      </div>

      <p className="sidebar-label">Menu utama</p>
      <nav className="sidebar-nav" aria-label="Menu Admin">
        {sidebarItems.map(({ label, href, icon: Icon }) => {
          const active =
            pathname === href ||
            (href !== "/dashboard" && pathname.startsWith(`${href}/`));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={active ? "nav-item active" : "nav-item"}
              onClick={onClose}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-env">
        <span className="sidebar-env-dot" aria-hidden="true" />
        <span>Supabase · PRD v2.0</span>
      </div>

      <div className="account">
        <div className="avatar" aria-hidden="true">
          {admin.initials}
        </div>
        <div className="account-info">
          <strong title={admin.displayName}>{admin.displayName}</strong>
          <small title={admin.email}>{admin.email}</small>
        </div>
        <form action={signOutAction}>
          <button
            type="submit"
            aria-label="Keluar dari panel Admin"
            title="Keluar"
            className="icon-button icon-button-danger"
          >
            <LogOut size={16} aria-hidden="true" />
          </button>
        </form>
      </div>
    </aside>
  );
}
