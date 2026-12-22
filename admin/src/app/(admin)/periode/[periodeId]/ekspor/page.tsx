import { notFound, redirect } from "next/navigation";
import { FileBarChart2, FileSpreadsheet, ShieldCheck } from "lucide-react";
import { getElection, getResults, getStats } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Banner, Card, PageHeading } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";
import { CsvDownload } from "@/components/domain/csv-download";

export default async function ExportPage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  if (election.status === "DRAFT" || election.status === "OPEN") {
    return (
      <RouteStateNotice
        title="Ekspor tersedia setelah periode ditutup"
        description="Ekspor hasil agregat dan laporan partisipasi dikunci selama periode belum berstatus CLOSED."
        backHref={routes.periode.detail(election.id)}
        backLabel="Kembali ke ringkasan"
      />
    );
  }
  if (election.status === "LOCKED") {
    redirect(routes.periode.arsip(election.id));
  }

  const results = getResults(election.id) ?? [];
  const stats = getStats(election.id);
  const resultRows = results.flatMap((result) =>
    result.candidates.map((candidate) => [
      result.positionName,
      candidate.candidateName,
      candidate.votes,
    ]),
  );
  const participationRows = stats
    ? [
        ["Total partisipan", stats.totalParticipants],
        ["PENDING", stats.pending],
        ["VALIDATED belum memilih", stats.validatedNotVoted],
        ["VOTED", stats.voted],
      ]
    : [];

  return (
    <>
      <PageHeading
        eyebrow="Ekspor"
        title="Unduh data periode"
        description="Dua keluaran CSV terpisah sesuai batas privasi PRD SORA KMK. Setiap unduhan tercatat di Audit Log."
      />

      <Banner tone="info" icon={<ShieldCheck size={16} />}>
        CSV hasil agregat tidak berisi email, NIM, auth_user_id, ID peserta,
        maupun pilihan individual.
      </Banner>

      <div className="grid-2">
        <Card className="export-card export-card-primary">
          <div className="export-card-icon" aria-hidden="true">
            <FileBarChart2 size={22} />
          </div>
          <h2>Hasil agregat</h2>
          <p className="muted">
            Ringkasan jumlah suara per jabatan dan kandidat tanpa identitas
            pemilih.
          </p>
          <div className="meta-chips">
            <span className="meta-chip tabular-nums">
              {resultRows.length} baris data
            </span>
            <span className="meta-chip">Jabatan · Kandidat · Suara</span>
          </div>
          <div className="export-card-footer">
            <CsvDownload
              electionId={election.id}
              exportKind="hasil"
              filename={`${election.id}-hasil.csv`}
              headers={["Jabatan", "Kandidat", "Suara"]}
              rows={resultRows}
              label="Unduh CSV hasil"
            />
          </div>
        </Card>

        <Card className="export-card export-card-teal">
          <div className="export-card-icon" aria-hidden="true">
            <FileSpreadsheet size={22} />
          </div>
          <h2>Partisipasi administratif</h2>
          <p className="muted">
            Empat angka statistik partisipasi tanpa memasangkan identitas dengan
            pilihan kandidat.
          </p>
          <div className="meta-chips">
            <span className="meta-chip tabular-nums">
              {participationRows.length} baris data
            </span>
            <span className="meta-chip">Metrik · Jumlah</span>
          </div>
          <div className="export-card-footer">
            <CsvDownload
              electionId={election.id}
              exportKind="partisipasi"
              filename={`${election.id}-partisipasi.csv`}
              headers={["Metrik", "Jumlah"]}
              rows={participationRows}
              label="Unduh CSV partisipasi"
            />
          </div>
        </Card>
      </div>
    </>
  );
}
