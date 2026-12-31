import { notFound } from "next/navigation";
import { getElection } from "@/lib/data/admin-repository";
import { getCurrentAcademicStartYear } from "@/lib/domain/academic-year";
import { routes } from "@/lib/routes";
import { Card, PageHeading } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";
import { PeriodForm } from "@/components/domain/period-form";

export default async function EditPeriodPage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const election = await getElection(periodeId);
  if (!election) notFound();
  if (election.status !== "DRAFT") {
    return (
      <RouteStateNotice
        title="Konfigurasi dibekukan"
        description="Informasi periode hanya dapat diubah ketika status masih DRAFT."
        backHref={routes.periode.detail(election.id)}
        backLabel="Kembali ke ringkasan"
      />
    );
  }

  const startYear = getCurrentAcademicStartYear();

  return (
    <>
      <PageHeading
        eyebrow="Ubah periode"
        title="Informasi periode"
        description="Perbarui nama atau tahun akademik periode selama status masih DRAFT."
      />
      <Card>
        <PeriodForm
          mode="edit"
          electionId={election.id}
          defaultName={election.name}
          defaultAcademicYear={election.academicYear}
          defaultScheduledOpenAt={election.scheduledOpenAtInput ?? ""}
          startYear={startYear}
          cancelHref={routes.periode.detail(election.id)}
        />
      </Card>
    </>
  );
}
