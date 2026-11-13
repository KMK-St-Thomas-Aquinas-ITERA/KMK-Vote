"use client";

import Link from "next/link";
import { LogOut, Sprout } from "lucide-react";
import { usePathname } from "next/navigation";
import { sidebarItems } from "@/lib/navigation";
import { signOutDemo } from "@/lib/auth-actions";

export function Sidebar() {
  const pathname = usePathname();
  return <aside className="sidebar">
    <div className="brand"><span className="brand-mark"><Sprout size={24} /></span><div><strong>SORA</strong><small>KMK ITERA</small></div></div>
    <p className="sidebar-label">MENU UTAMA</p>
    <nav className="sidebar-nav">{sidebarItems.map(({ label, href, icon: Icon }) => {
      const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
      return <Link key={href} href={href} className={active ? "nav-item active" : "nav-item"}><Icon size={20} /><span>{label}</span></Link>;
    })}</nav>
    <div className="sidebar-note"><Sprout size={24} /><strong>Tumbuh bersama</strong><span>Kelola pemilu KMK dengan transparan.</span></div>
    <div className="account"><div className="avatar">AK</div><div><strong>Admin KMK</strong><small>admin@kmk.itera.ac.id</small></div><form action={signOutDemo}><button aria-label="Keluar" className="icon-button"><LogOut size={18} /></button></form></div>
  </aside>;
}
