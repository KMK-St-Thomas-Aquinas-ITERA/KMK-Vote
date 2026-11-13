import { redirect, notFound } from "next/navigation";
import { FileDown, LockKeyhole } from "lucide-react";
import { getElection, getResults, getStats } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Card, PageHeading, Banner } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";
import { CsvDownload } from "@/components/domain/csv-download";

export default async function ExportPage({ params }: { params: Promise<{ periodeId: string }> }) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  if (election.status === "DRAFT" || election.status === "OPEN") return <RouteStateNotice title="Ekspor tersedia setelah periode ditutup" description="Ekspor hasil dan laporan administratif dikunci selama periode belum CLOSED." />;
  if (election.status === "LOCKED") redirect(routes.periode.arsip(election.id));
  const results = getResults(election.id) ?? [];
  const stats = getStats(election.id);
  const resultRows = results.flatMap((result) => result.candidates.map((candidate) => [result.positionName, candidate.candidateName, candidate.votes]));
  const participationRows = stats ? [["Total partisipan", stats.totalParticipants], ["PENDING", stats.pending], ["VALIDATED belum memilih", stats.validatedNotVoted], ["VOTED", stats.voted]] : [];
  return <><PageHeading eyebrow="EKSPOR" title="Unduh data periode" description="Dua keluaran terpisah sesuai batas privasi PRD." /><Banner><LockKeyhole size={16} /> CSV hasil tidak berisi email, NIM, ID peserta, atau pilihan individual.</Banner><div className="grid-2"><Card><FileDown size={28} color="var(--brand)" /><h2 style={{ marginTop: 16 }}>Hasil agregat</h2><p className="muted">Per posisi, kandidat, dan jumlah suara.</p><CsvDownload filename={`${election.id}-hasil.csv`} headers={["Jabatan", "Kandidat", "Suara"]} rows={resultRows} label="Unduh CSV hasil" /></Card><Card><FileDown size={28} color="var(--brand)" /><h2 style={{ marginTop: 16 }}>Partisipasi administratif</h2><p className="muted">Empat angka statistik partisipasi tanpa memasangkan identitas dengan pilihan.</p><CsvDownload filename={`${election.id}-partisipasi.csv`} headers={["Metrik", "Jumlah"]} rows={participationRows} label="Unduh CSV partisipasi" /></Card></div></>;
}
