import Link from "next/link";
import { Pencil } from "lucide-react";
import type { Election } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { Badge, Button } from "@/components/ui";
import { LifecycleActions } from "./lifecycle-actions";
import { PeriodTabs } from "@/components/layout/period-tabs";

export function PeriodHeader({ election }: { election: Election }) {
  return <><div className="period-header"><div><p className="eyebrow">PERIODE PEMILU</p><h1>{election.name}</h1><p className="muted">{election.academicYear}</p></div><div className="period-actions"><Badge status={election.status}>{election.status}</Badge>{election.status === "DRAFT" && <Link href={routes.periode.ubah(election.id)}><Button variant="secondary"><Pencil size={16} /> Ubah</Button></Link>}<LifecycleActions id={election.id} status={election.status} /></div></div><PeriodTabs id={election.id} status={election.status} /></>;
}
