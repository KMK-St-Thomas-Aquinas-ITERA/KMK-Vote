import { notFound, redirect } from "next/navigation";
import { getElection, getResults } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Badge, Card, PageHeading, ProgressBar } from "@/components/ui";
import { CsvDownload } from "@/components/domain/csv-download";

export default async function ArchivePage({ params }: { params: Promise<{ periodeId: string }> }) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  if (election.status !== "LOCKED") redirect(routes.periode.detail(election.id));
  const results = getResults(election.id) ?? [];
  const rows = results.flatMap((result) => result.candidates.map((candidate) => [result.positionName, candidate.candidateName, candidate.votes]));
  return <><PageHeading eyebrow="ARSIP PERIODE" title={election.name} description="Data historis read-only melalui operasi normal." actions={<Badge status="LOCKED">LOCKED</Badge>} /><div className="grid-2">{results.map((result) => <Card key={result.positionId}><h2>{result.positionName}</h2><p className="muted">Total suara: {result.totalVotes}</p>{result.candidates.map((candidate) => <div className="result-row" key={candidate.candidateId}><header><span>{candidate.candidateName}</span><strong>{candidate.votes}</strong></header><ProgressBar value={candidate.votes} max={result.totalVotes} /></div>)}</Card>)}</div><Card style={{ marginTop: 24 }}><h2>Unduh arsip</h2><p className="muted">Keluaran tetap terpisah dan tidak memuat pilihan individual.</p><div className="heading-actions"><CsvDownload filename={`${election.id}-hasil.csv`} headers={["Jabatan", "Kandidat", "Suara"]} rows={rows} label="CSV hasil agregat" /><CsvDownload filename={`${election.id}-partisipasi.csv`} headers={["Metrik", "Jumlah"]} rows={[]} label="CSV partisipasi" /></div></Card></>;
}
