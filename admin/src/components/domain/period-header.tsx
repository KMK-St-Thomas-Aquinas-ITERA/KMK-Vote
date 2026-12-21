import { LockKeyhole, Pencil } from "lucide-react";
import type { Election } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { Badge, ButtonLink } from "@/components/ui";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { PeriodTabs } from "@/components/layout/period-tabs";
import { LifecycleActions } from "./lifecycle-actions";

export function PeriodHeader({ election }: { election: Election }) {
  return (
    <>
      <Breadcrumb
        items={[
          { label: "Periode", href: routes.periode.list },
          { label: election.name },
        ]}
      />
      <div className="period-header">
        <div>
          <p className="eyebrow">Periode pemilu</p>
          <h1>{election.name}</h1>
          <div className="period-header-sub">
            <Badge status={election.status}>
              {election.status === "LOCKED" && (
                <LockKeyhole size={11} aria-hidden="true" />
              )}
              <span>{election.status}</span>
            </Badge>
            <span className="muted">Tahun akademik {election.academicYear}</span>
          </div>
        </div>
        <div className="period-actions">
          {election.status === "DRAFT" && (
            <ButtonLink
              href={routes.periode.ubah(election.id)}
              variant="secondary"
            >
              <Pencil size={15} aria-hidden="true" />
              <span>Ubah</span>
            </ButtonLink>
          )}
          <LifecycleActions id={election.id} status={election.status} />
        </div>
      </div>
      <PeriodTabs id={election.id} status={election.status} />
    </>
  );
}
