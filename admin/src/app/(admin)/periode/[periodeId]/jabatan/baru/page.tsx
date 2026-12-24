import { notFound } from "next/navigation";
import { getElection } from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import { Card, PageHeading } from "@/components/ui";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { RouteStateNotice } from "@/components/domain/route-state-notice";
import { PositionForm } from "@/components/domain/position-form";

export default async function NewPositionPage({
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
        description="Jabatan hanya dapat ditambahkan ketika periode berstatus DRAFT."
        backHref={routes.periode.jabatan(election.id)}
        backLabel="Kembali ke jabatan"
      />
    );
  }

  const nextOrder =
    election.positions.length > 0
      ? Math.max(...election.positions.map((item) => item.displayOrder)) + 1
      : 1;

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Jabatan & kandidat", href: routes.periode.jabatan(election.id) },
          { label: "Tambah jabatan" },
        ]}
      />
      <PageHeading
        eyebrow="Jabatan baru"
        title="Tambah jabatan"
        description="Gunakan nama jabatan bebas sesuai kebutuhan pemilihan. Setiap jabatan wajib dipilih tepat satu kandidat."
      />
      <Card>
        <PositionForm
          mode="create"
          electionId={election.id}
          defaultDisplayOrder={nextOrder}
          cancelHref={routes.periode.jabatan(election.id)}
        />
      </Card>
    </>
  );
}
