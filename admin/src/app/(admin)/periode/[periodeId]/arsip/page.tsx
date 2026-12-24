import { notFound, redirect } from "next/navigation";
import {
  Award,
  Clock3,
  LockKeyhole,
  Percent,
  Users,
  Vote,
} from "lucide-react";
import {
  getElection,
  getResults,
  getStats,
} from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import {
  Badge,
  Banner,
  Card,
  PageHeading,
  ProgressBar,
} from "@/components/ui";
import { CsvDownload } from "@/components/domain/csv-download";
import { ParticipationBar } from "@/components/domain/participation-bar";

function formatShare(votes: number, total: number): string {
  if (total <= 0) return "0,0%";
  return `${((votes / total) * 100).toFixed(1).replace(".", ",")}%`;
}

function formatTurnout(percent: number): string {
  return `${percent.toFixed(1).replace(".", ",")}%`;
}

export default async function ArchivePage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const election = await getElection(periodeId);
  if (!election) notFound();
  if (election.status !== "LOCKED") {
    redirect(routes.periode.detail(election.id));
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
        eyebrow="Arsip periode"
        title="Data historis terkunci"
        description={
          election.lockedAt
            ? `Dikunci pada ${election.lockedAt}. Data hanya dapat dibaca dan diekspor.`
            : "Data historis bersifat read-only melalui operasi normal."
        }
        actions={<Badge status="LOCKED">LOCKED</Badge>}
      />

      <Banner tone="info" icon={<LockKeyhole size={16} />}>
        Periode ini sudah dikunci. Mutasi konfigurasi, DPT, dan surat suara
        tidak diizinkan melalui operasi normal.
      </Banner>

      <div className="grid-4">
        <Card className="stat-card stat-card-brand">
          <div className="stat-card-head">
            <span>Total DPT</span>
            <span className="stat-icon">
              <Users size={18} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{stats.totalDpt}</strong>
          <span className="stat-hint">
            Impor: {stats.importCount} · Susulan:{" "}
            {stats.validatorAddedCount + stats.adminAddedCount}
          </span>
        </Card>
        <Card className="stat-card stat-card-emerald">
          <div className="stat-card-head">
            <span>Sudah memilih</span>
            <span className="stat-icon stat-icon-success">
              <Vote size={18} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{stats.votedCount}</strong>
          <span className="stat-hint">Suara berhasil tercatat</span>
        </Card>
        <Card className="stat-card stat-card-amber">
          <div className="stat-card-head">
            <span>Belum memilih</span>
            <span className="stat-icon stat-icon-warning">
              <Clock3 size={18} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{stats.unvotedCount}</strong>
          <span className="stat-hint">Tidak menggunakan hak pilih</span>
        </Card>
        <Card className="stat-card stat-card-teal">
          <div className="stat-card-head">
            <span>Turnout akhir</span>
            <span className="stat-icon stat-icon-teal">
              <Percent size={18} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">
            {formatTurnout(stats.turnoutPercent)}
          </strong>
          <span className="stat-hint">Rasio VOTED / Total DPT</span>
        </Card>
      </div>

      <ParticipationBar
        stats={stats}
        title="Distribusi akhir partisipasi DPT"
        className="section-gap"
      />

      <div className="grid-2 section-gap">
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
                Rekap akhir tersimpan permanen pada arsip periode.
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

      <Card className="section-gap">
        <h2>Unduh arsip</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Keluaran CSV tetap terpisah antara hasil agregat dan partisipasi DPT.
          Setiap pengunduhan tercatat di Audit Log.
        </p>
        <div className="heading-actions" style={{ marginTop: 18 }}>
          <CsvDownload
            electionId={election.id}
            exportKind="hasil"
            label="CSV hasil agregat"
            disabled={candidateRowsCount === 0}
          />
          <CsvDownload
            electionId={election.id}
            exportKind="partisipasi"
            label="CSV partisipasi DPT"
            disabled={stats.totalDpt === 0}
          />
        </div>
      </Card>
    </>
  );
}
