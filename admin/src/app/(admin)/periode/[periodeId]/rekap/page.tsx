import { redirect, notFound } from "next/navigation";
import { getElection, getResults } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Card, PageHeading, ProgressBar } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";

export default async function ResultsPage({ params }: { params: Promise<{ periodeId: string }> }) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  if (election.status === "DRAFT" || election.status === "OPEN") return <RouteStateNotice title="Hasil terkunci sampai periode ditutup" description="Rekap agregat tidak menampilkan angka apa pun sebelum status CLOSED." />;
  if (election.status === "LOCKED") redirect(routes.periode.arsip(election.id));
  const results = getResults(election.id) ?? [];
  return <><PageHeading eyebrow="REKAPITULASI" title="Hasil agregat" description="Jumlah suara per kandidat dengan denominator total suara pada jabatan terkait." /><div className="grid-2">{results.map((result) => <Card key={result.positionId}><h2>{result.positionName}</h2><p className="muted">Total suara: {result.totalVotes}</p>{result.candidates.map((candidate) => <div className="result-row" key={candidate.candidateId}><header><span>{candidate.candidateName}</span><strong>{candidate.votes}</strong></header><ProgressBar value={candidate.votes} max={result.totalVotes} /></div>)}</Card>)}</div></>;
}
