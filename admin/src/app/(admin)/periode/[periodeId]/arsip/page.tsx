import { notFound, redirect } from "next/navigation";
import {
  Clock3,
  LockKeyhole,
  UserCheck,
  Users,
  Vote,
} from "lucide-react";
import { getElection, getResults, getStats } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import {
  Badge,
  Banner,
  Card,
  PageHeading,
  ProgressBar,
} from "@/components/ui";
import { CsvDownload } from "@/components/domain/csv-download";

function formatShare(votes: number, total: number): string {
  if (total <= 0) return "0,0%";
  return `${((votes / total) * 100).toFixed(1).replace(".", ",")}%`;
}

export default async function ArchivePage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  if (election.status !== "LOCKED") {
    redirect(routes.periode.detail(election.id));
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
        eyebrow="Arsip periode"
        title="Data historis terkunci"
        description={
          election.lockedAt
            ? `Dikunci pada ${election.lockedAt}${election.lockedBy ? ` oleh ${election.lockedBy}` : ""}. Data hanya dapat dibaca dan diekspor.`
            : "Data historis bersifat read-only melalui operasi normal."
        }
        actions={
          <Badge status="LOCKED">
            <LockKeyhole size={11} aria-hidden="true" />
            <span>LOCKED</span>
          </Badge>
        }
      />

      <Banner tone="info" icon={<LockKeyhole size={16} />}>
        Periode ini sudah dikunci. Mutasi konfigurasi, validasi, dan surat
        suara tidak diizinkan melalui operasi normal.
      </Banner>

      {stats && (
        <div className="grid-4">
          <Card className="stat-card">
            <div className="stat-card-head">
              <span>Total partisipan</span>
              <span className="stat-icon">
                <Users size={17} aria-hidden="true" />
              </span>
            </div>
            <strong className="stat-value">{stats.totalParticipants}</strong>
            <span className="stat-hint">Akun tercatat (tanpa DPT)</span>
          </Card>
          <Card className="stat-card">
            <div className="stat-card-head">
              <span>PENDING</span>
              <span className="stat-icon stat-icon-warning">
                <Clock3 size={17} aria-hidden="true" />
              </span>
            </div>
            <strong className="stat-value">{stats.pending}</strong>
            <span className="stat-hint">Tidak tervalidasi saat penutupan</span>
          </Card>
          <Card className="stat-card">
            <div className="stat-card-head">
              <span>VALIDATED</span>
              <span className="stat-icon">
                <UserCheck size={17} aria-hidden="true" />
              </span>
            </div>
            <strong className="stat-value">{stats.validatedNotVoted}</strong>
            <span className="stat-hint">Tervalidasi, tidak memilih</span>
          </Card>
          <Card className="stat-card">
            <div className="stat-card-head">
              <span>VOTED</span>
              <span className="stat-icon stat-icon-success">
                <Vote size={17} aria-hidden="true" />
              </span>
            </div>
            <strong className="stat-value">{stats.voted}</strong>
            <span className="stat-hint">Suara berhasil tercatat</span>
          </Card>
        </div>
      )}

      <div className="grid-2 section-gap">
        {results.map((result) => {
          const topVotes = Math.max(
            0,
            ...result.candidates.map((item) => item.votes),
          );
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
                {result.candidates.map((candidate) => {
                  const isLeading =
                    result.totalVotes > 0 && candidate.votes === topVotes;
                  return (
                    <div
                      className={`result-row ${isLeading ? "result-row-leading" : ""}`.trim()}
                      key={candidate.candidateId}
                    >
                      <header>
                        <span className="result-name">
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
          Keluaran CSV tetap terpisah antara hasil agregat dan partisipasi
          administratif. Setiap pengunduhan tercatat di Audit Log.
        </p>
        <div className="heading-actions" style={{ marginTop: 18 }}>
          <CsvDownload
            electionId={election.id}
            exportKind="hasil"
            filename={`${election.id}-hasil.csv`}
            headers={["Jabatan", "Kandidat", "Suara"]}
            rows={resultRows}
            label="CSV hasil agregat"
          />
          <CsvDownload
            electionId={election.id}
            exportKind="partisipasi"
            filename={`${election.id}-partisipasi.csv`}
            headers={["Metrik", "Jumlah"]}
            rows={participationRows}
            label="CSV partisipasi"
          />
        </div>
      </Card>
    </>
  );
}
