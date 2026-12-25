import { notFound } from "next/navigation";
import { getElection } from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import { Card, PageHeading } from "@/components/ui";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { RouteStateNotice } from "@/components/domain/route-state-notice";
import { PositionForm } from "@/components/domain/position-form";

export default async function EditPositionPage({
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
        description="Jabatan hanya dapat diubah ketika periode berstatus DRAFT."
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
        ]}
      />
      <PageHeading
        eyebrow="Ubah jabatan"
        title={position.name}
        description="Perbarui nama, urutan tampil, atau status aktif jabatan."
      />
      <Card>
        <PositionForm
          mode="edit"
          electionId={election.id}
          positionId={position.id}
          defaultName={position.name}
          defaultDisplayOrder={position.displayOrder}
          defaultIsActive={position.isActive}
          cancelHref={routes.periode.jabatan(election.id)}
        />
      </Card>
    </>
  );
}
