"use client";

import { Bell, PanelLeftClose } from "lucide-react";
import { usePathname } from "next/navigation";
import { sidebarItems } from "@/lib/navigation";

export function Topbar() {
  const pathname = usePathname();
  const context = sidebarItems.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  return <header className="topbar"><div className="topbar-context"><PanelLeftClose size={18} /><span>{context?.label ?? "Admin"}</span></div><div className="topbar-period"><span>Periode aktif</span><span className="status-dot" /> <span>OPEN</span><Bell size={18} /></div></header>;
}
