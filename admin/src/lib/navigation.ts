import {
  CalendarRange,
  LayoutDashboard,
  ScrollText,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import type { ElectionStatus } from "@/lib/domain/types";
import { routes } from "@/lib/routes";

export type NavItem = { label: string; href: string; icon: LucideIcon };

export const sidebarItems: NavItem[] = [
  { label: "Dashboard", href: routes.dashboard, icon: LayoutDashboard },
  { label: "Periode", href: routes.periode.list, icon: CalendarRange },
  { label: "Staf & Validator", href: routes.validator.list, icon: UserCheck },
  { label: "Audit Log", href: routes.audit, icon: ScrollText },
];

export function periodeTabs(status: ElectionStatus, id: string) {
  const tabs = [
    { label: "Ringkasan", href: routes.periode.detail(id), exact: true },
    { label: "Jabatan & Kandidat", href: routes.periode.jabatan(id), exact: false },
    { label: "DPT", href: routes.periode.dpt(id), exact: false },
  ];
  if (status === "OPEN" || status === "CLOSED") {
    tabs.push({ label: "Statistik", href: routes.periode.statistik(id), exact: false });
  }
  if (status === "CLOSED") {
    tabs.push({ label: "Rekap", href: routes.periode.rekap(id), exact: false });
    tabs.push({ label: "Ekspor", href: routes.periode.ekspor(id), exact: false });
  }
  if (status === "LOCKED") {
    tabs.push({ label: "Arsip", href: routes.periode.arsip(id), exact: false });
  }
  return tabs;
}

export function breadcrumbs(items: Array<{ label: string; href?: string }>) {
  return items;
}
