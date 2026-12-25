import { notFound } from "next/navigation";
import { getElection } from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import { Card, PageHeading } from "@/components/ui";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { RouteStateNotice } from "@/components/domain/route-state-notice";
import { CandidateForm } from "@/components/domain/candidate-form";

export default async function EditCandidatePage({
  params,
}: {
  params: Promise<{ periodeId: string; jabatanId: string; kandidatId: string }>;
}) {
  const { periodeId, jabatanId, kandidatId } = await params;
  const election = await getElection(periodeId);
  const position = election?.positions.find((item) => item.id === jabatanId);
  const candidate = position?.candidates.find((item) => item.id === kandidatId);
  if (!election || !position || !candidate) notFound();
  if (election.status !== "DRAFT") {
    return (
      <RouteStateNotice
        title="Konfigurasi dibekukan"
        description="Kandidat hanya dapat diubah ketika periode berstatus DRAFT."
        backHref={routes.periode.jabatan(election.id)}
        backLabel="Kembali ke jabatan"
      />
    );
  }

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Jabatan & kandidat", href: routes.periode.jabatan(election.id) },
          { label: position.name },
          { label: candidate.name },
        ]}
      />
      <PageHeading
        eyebrow={`Kandidat · ${position.name}`}
        title={`Ubah ${candidate.name}`}
        description="Perbarui detail dan foto kandidat selama periode masih berstatus DRAFT."
      />
      <Card>
        <CandidateForm
          mode="edit"
          electionId={election.id}
          positionId={position.id}
          candidateId={candidate.id}
          defaultValues={{
            name: candidate.name,
            number: candidate.number,
            profile: candidate.profile,
            vision: candidate.vision,
            mission: candidate.mission,
            workProgram: candidate.workProgram,
            photoPath: candidate.photoPath,
            photoUrl: candidate.photoUrl,
            isActive: candidate.isActive,
          }}
          cancelHref={routes.periode.jabatan(election.id)}
        />
      </Card>
    </>
  );
}
