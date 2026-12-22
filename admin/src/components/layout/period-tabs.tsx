"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { periodeTabs } from "@/lib/navigation";
import type { ElectionStatus } from "@/lib/domain/types";

export function PeriodTabs({
  id,
  status,
}: {
  id: string;
  status: ElectionStatus;
}) {
  const pathname = usePathname();
  const tabs = periodeTabs(status, id);

  return (
    <nav className="tabs" aria-label="Navigasi periode">
      {tabs.map((tab) => {
        const active = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={active ? "tab active" : "tab"}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
