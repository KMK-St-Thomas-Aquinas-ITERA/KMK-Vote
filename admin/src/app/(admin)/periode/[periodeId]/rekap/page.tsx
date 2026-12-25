import { notFound, redirect } from "next/navigation";
import { ArrowUpRight, Award, BarChart3, ShieldCheck } from "lucide-react";
import { getElection, getResults } from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import {
  Badge,
  Banner,
  ButtonLink,
  Card,
  EmptyState,
  PageHeading,
  ProgressBar,
} from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";

function formatShare(votes: number, total: number): string {
  if (total <= 0) return "0,0%";
  return `${((votes / total) * 100).toFixed(1).replace(".", ",")}%`;
}

export default async function ResultsPage({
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
        title="Hasil terkunci sampai periode ditutup"
        description="Rekap agregat tidak menampilkan angka perolehan suara apa pun sebelum status berubah menjadi CLOSED."
        backHref={routes.periode.detail(election.id)}
        backLabel="Kembali ke ringkasan"
      />
    );
  }
  if (election.status === "LOCKED") {
    redirect(routes.periode.arsip(election.id));
  }

  const results = await getResults(election.id);

  return (
    <>
      <PageHeading
        eyebrow="Rekapitulasi"
        title="Hasil agregat"
        description="Jumlah suara dihitung per posisi dan per kandidat tanpa relasi ke identitas pemilih."
        actions={
          <ButtonLink
            href={routes.periode.ekspor(election.id)}
            variant="secondary"
          >
            <span>Ekspor CSV</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </ButtonLink>
        }
      />

      <Banner tone="info" icon={<ShieldCheck size={16} />}>
        Hasil agregat hanya bersumber dari pilihan anonim pada masing-masing
        jabatan. Pilihan individual tidak tersedia untuk Admin.
      </Banner>

      {results.length === 0 ? (
        <EmptyState
          icon={<BarChart3 size={22} aria-hidden="true" />}
          title="Belum ada data rekapitulasi"
          description="Belum ada suara tercatat untuk periode ini."
        />
      ) : (
        <div className="grid-2">
          {results.map((result) => {
            const ranked = [...result.candidates].sort(
              (a, b) => b.votes - a.votes,
            );
            const topVotes = ranked[0]?.votes ?? 0;
            return (
              <Card key={result.positionId}>
                <div className="card-header" style={{ marginBottom: 4 }}>
                  <h2>{result.positionName}</h2>
                  <Badge status="info" className="tabular-nums">
                    {result.totalVotes} suara
                  </Badge>
                </div>
                <p className="muted">
                  Denominator persentase: total suara pada jabatan{" "}
                  {result.positionName}.
                </p>

                <div className="result-list">
                  {ranked.map((candidate, index) => {
                    const isLeading =
                      result.totalVotes > 0 && candidate.votes === topVotes;
                    return (
                      <div
                        className={`result-row ${isLeading ? "result-row-leading" : ""}`.trim()}
                        key={candidate.candidateId}
                      >
                        <header>
                          <span className="result-name">
                            <span
                              className={`rank-pill ${isLeading ? "rank-pill-leading" : ""}`.trim()}
                              aria-label={`Peringkat ${index + 1}`}
                            >
                              {isLeading ? (
                                <Award size={13} aria-hidden="true" />
                              ) : (
                                `#${index + 1}`
                              )}
                            </span>
                            <span>{candidate.candidateName}</span>
                            {isLeading && <Badge status="open">Tertinggi</Badge>}
                          </span>
                          <strong className="result-score">
                            {candidate.votes}
                            <span>
                              ({formatShare(candidate.votes, result.totalVotes)})
                            </span>
                          </strong>
                        </header>
                        <ProgressBar
                          value={candidate.votes}
                          max={result.totalVotes}
                          muted={!isLeading}
                          label={`Perolehan suara ${candidate.candidateName}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
