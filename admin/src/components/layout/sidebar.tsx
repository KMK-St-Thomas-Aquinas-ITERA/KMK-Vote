"use client";

import Link from "next/link";
import { LogOut, Sprout, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { sidebarItems } from "@/lib/navigation";
import { signOutDemo } from "@/lib/auth-actions";

export function Sidebar({
  isOpen = false,
  onClose,
}: {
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
            <Sprout size={20} />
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
            <X size={20} />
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
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-note">
        <div className="sidebar-note-head">
          <Sprout size={16} aria-hidden="true" />
          <span>Mode Frontend Demo</span>
        </div>
        <p>
          Data berjalan di memori lokal. Seluruh aturan lifecycle mengikuti PRD
          SORA KMK v1.2.
        </p>
      </div>

      <div className="account">
        <div className="avatar" aria-hidden="true">
          AK
        </div>
        <div className="account-info">
          <strong>Admin KMK</strong>
          <small>admin@kmk.itera.ac.id</small>
        </div>
        <form action={signOutDemo}>
          <button
            type="submit"
            aria-label="Keluar dari panel Admin"
            title="Keluar"
            className="icon-button icon-button-danger"
          >
            <LogOut size={17} aria-hidden="true" />
          </button>
        </form>
      </div>
    </aside>
  );
}
