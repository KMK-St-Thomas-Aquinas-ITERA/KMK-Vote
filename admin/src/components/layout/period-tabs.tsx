"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { periodeTabs } from "@/lib/navigation";
import type { ElectionStatus } from "@/lib/domain/types";

export function PeriodTabs({ id, status }: { id: string; status: ElectionStatus }) {
  const pathname = usePathname();
  return <nav className="tabs">{periodeTabs(status, id).map((tab) => <Link key={tab.href} className={(tab.exact ? pathname === tab.href : pathname.startsWith(tab.href)) ? "tab active" : "tab"} href={tab.href}>{tab.label}</Link>)}</nav>;
}
