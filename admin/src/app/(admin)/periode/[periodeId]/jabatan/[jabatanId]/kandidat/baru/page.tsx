import { notFound } from "next/navigation";
import { getElection } from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import { Card, PageHeading } from "@/components/ui";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { RouteStateNotice } from "@/components/domain/route-state-notice";
import { CandidateForm } from "@/components/domain/candidate-form";

export default async function NewCandidatePage({
  params,
}: {
  params: Promise<{ periodeId: string; jabatanId: string }>;
}) {
  const { periodeId, jabatanId } = await params;
  const election = await getElection(periodeId);
  const position = election?.positions.find((item) => item.id === jabatanId);
  if (!election || !position) notFound();
  if (election.status !== "DRAFT") {
    return (
      <RouteStateNotice
        title="Konfigurasi dibekukan"
        description="Kandidat hanya dapat ditambahkan ketika periode berstatus DRAFT."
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
          { label: "Tambah kandidat" },
        ]}
      />
      <PageHeading
        eyebrow={`Kandidat · ${position.name}`}
        title="Tambah kandidat"
        description="Lengkapi identitas, foto, profil, visi, misi, dan program kerja kandidat."
      />
      <Card>
        <CandidateForm
          mode="create"
          electionId={election.id}
          positionId={position.id}
          cancelHref={routes.periode.jabatan(election.id)}
        />
      </Card>
    </>
  );
}
