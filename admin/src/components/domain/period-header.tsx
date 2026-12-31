import { Check, Pencil } from "lucide-react";
import type {
  Election,
  ElectionStatus,
  ReadinessCheck,
} from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { Badge, ButtonLink } from "@/components/ui";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { PeriodTabs } from "@/components/layout/period-tabs";
import { LifecycleActions } from "./lifecycle-actions";

const LIFECYCLE_ORDER: ElectionStatus[] = ["DRAFT", "OPEN", "CLOSED", "LOCKED"];

function stepTimestamp(election: Election, step: ElectionStatus): string {
  if (step === "DRAFT") return election.createdAt;
  if (step === "OPEN") return election.openedAt ?? "Belum dibuka";
  if (step === "CLOSED") return election.closedAt ?? "Belum ditutup";
  return election.lockedAt ?? "Belum dikunci";
}

export function PeriodHeader({
  election,
  openBlockingChecks = [],
}: {
  election: Election;
  openBlockingChecks?: ReadinessCheck[];
}) {
  const currentIndex = LIFECYCLE_ORDER.indexOf(election.status);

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
            <Badge status={election.status}>{election.status}</Badge>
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
          <LifecycleActions
            id={election.id}
            status={election.status}
            openBlockingChecks={openBlockingChecks}
          />
        </div>
      </div>

      <ol className="lifecycle-stepper" aria-label="Tahapan lifecycle periode">
        {LIFECYCLE_ORDER.map((step, index) => {
          const isDone = index < currentIndex;
          const isCurrent = index === currentIndex;
          const stateClass = isDone
            ? "is-done"
            : isCurrent
              ? "is-current"
              : "";
          return (
            <li
              key={step}
              className={`step-item ${stateClass}`.trim()}
              aria-current={isCurrent ? "step" : undefined}
            >
              <span className="step-node" aria-hidden="true">
                {isDone ? <Check size={13} strokeWidth={2.5} /> : index + 1}
              </span>
              <div className="step-copy">
                <span className="step-label">{step}</span>
                <span className="step-time">{stepTimestamp(election, step)}</span>
              </div>
            </li>
          );
        })}
      </ol>

      <PeriodTabs id={election.id} status={election.status} />
    </>
  );
}
