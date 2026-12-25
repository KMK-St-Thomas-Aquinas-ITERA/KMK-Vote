import { notFound, redirect } from "next/navigation";
import { FileBarChart2, FileSpreadsheet, ShieldCheck } from "lucide-react";
import {
  getElection,
  getResults,
  getStats,
} from "@/lib/data/admin-repository";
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
  const election = await getElection(periodeId);
  if (!election) notFound();
  if (election.status === "DRAFT" || election.status === "OPEN") {
    return (
      <RouteStateNotice
        title="Ekspor tersedia setelah periode ditutup"
        description="Ekspor hasil agregat dan laporan partisipasi DPT dikunci selama periode belum berstatus CLOSED."
        backHref={routes.periode.detail(election.id)}
        backLabel="Kembali ke ringkasan"
      />
    );
  }
  if (election.status === "LOCKED") {
    redirect(routes.periode.arsip(election.id));
  }

  const [results, stats] = await Promise.all([
    getResults(election.id),
    getStats(election.id),
  ]);
  const candidateRowsCount = results.reduce(
    (sum, pos) => sum + pos.candidates.length,
    0,
  );

  return (
    <>
      <PageHeading
        eyebrow="Ekspor"
        title="Unduh data periode"
        description="Dua keluaran CSV terpisah yang dihasilkan langsung oleh fungsi RPC PostgreSQL dengan sanitasi formula spreadsheet. Setiap unduhan tercatat di Audit Log."
      />

      <Banner tone="info" icon={<ShieldCheck size={16} />}>
        CSV hasil agregat tidak berisi email, NIM, auth_user_id, maupun pilihan
        individual. CSV partisipasi DPT tidak berisi kolom Agama maupun isi
        surat suara.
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
              {candidateRowsCount} baris kandidat
            </span>
            <span className="meta-chip">Jabatan · Kandidat · Suara</span>
          </div>
          <div className="export-card-footer">
            <CsvDownload
              electionId={election.id}
              exportKind="hasil"
              label="Unduh CSV hasil"
              disabled={candidateRowsCount === 0}
            />
          </div>
        </Card>

        <Card className="export-card export-card-teal">
          <div className="export-card-icon" aria-hidden="true">
            <FileSpreadsheet size={22} />
          </div>
          <h2>Partisipasi DPT</h2>
          <p className="muted">
            Daftar administratif status memilih DPT (NIM, nama, fakultas, prodi,
            angkatan, sumber, status) tanpa Agama dan tanpa pilihan suara.
          </p>
          <div className="meta-chips">
            <span className="meta-chip tabular-nums">
              {stats.totalDpt} baris DPT
            </span>
            <span className="meta-chip">Tanpa Agama & suara</span>
          </div>
          <div className="export-card-footer">
            <CsvDownload
              electionId={election.id}
              exportKind="partisipasi"
              label="Unduh CSV partisipasi DPT"
              disabled={stats.totalDpt === 0}
            />
          </div>
        </Card>
      </div>
    </>
  );
}
