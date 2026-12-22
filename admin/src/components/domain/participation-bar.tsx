import type { ParticipationStats } from "@/lib/domain/types";
import { Card } from "@/components/ui";

function formatPct(value: number, total: number): string {
  if (total <= 0) return "0,0%";
  return `${((value / total) * 100).toFixed(1).replace(".", ",")}%`;
}

export function ParticipationBar({
  stats,
  title = "Distribusi status partisipan tercatat",
  className = "",
}: {
  stats: ParticipationStats;
  title?: string;
  className?: string;
}) {
  const total = stats.totalParticipants;
  const votedPct = total > 0 ? (stats.voted / total) * 100 : 0;
  const validatedPct = total > 0 ? (stats.validatedNotVoted / total) * 100 : 0;
  const pendingPct = total > 0 ? (stats.pending / total) * 100 : 0;

  return (
    <Card className={`participation-card ${className}`.trim()}>
      <div className="participation-head">
        <h2>{title}</h2>
        <span className="participation-total">
          Denominator: <strong>{total}</strong> akun tercatat
        </span>
      </div>

      <div
        className="participation-track"
        role="img"
        aria-label={`Distribusi partisipan: ${stats.voted} sudah memilih, ${stats.validatedNotVoted} tervalidasi belum memilih, ${stats.pending} menunggu validasi dari ${total} akun tercatat`}
      >
        {votedPct > 0 && (
          <span
            className="participation-seg participation-seg-voted"
            style={{ width: `${votedPct}%` }}
            title={`VOTED: ${stats.voted} (${formatPct(stats.voted, total)})`}
          />
        )}
        {validatedPct > 0 && (
          <span
            className="participation-seg participation-seg-validated"
            style={{ width: `${validatedPct}%` }}
            title={`VALIDATED belum memilih: ${stats.validatedNotVoted} (${formatPct(stats.validatedNotVoted, total)})`}
          />
        )}
        {pendingPct > 0 && (
          <span
            className="participation-seg participation-seg-pending"
            style={{ width: `${pendingPct}%` }}
            title={`PENDING: ${stats.pending} (${formatPct(stats.pending, total)})`}
          />
        )}
      </div>

      <div className="participation-legend">
        <div className="participation-legend-item">
          <span className="legend-dot legend-dot-voted" aria-hidden="true" />
          <div className="legend-meta">
            <span className="legend-label">VOTED (Sudah memilih)</span>
            <span className="legend-value">
              {stats.voted}
              <span>({formatPct(stats.voted, total)})</span>
            </span>
          </div>
        </div>
        <div className="participation-legend-item">
          <span
            className="legend-dot legend-dot-validated"
            aria-hidden="true"
          />
          <div className="legend-meta">
            <span className="legend-label">VALIDATED (Belum memilih)</span>
            <span className="legend-value">
              {stats.validatedNotVoted}
              <span>({formatPct(stats.validatedNotVoted, total)})</span>
            </span>
          </div>
        </div>
        <div className="participation-legend-item">
          <span className="legend-dot legend-dot-pending" aria-hidden="true" />
          <div className="legend-meta">
            <span className="legend-label">PENDING (Menunggu validasi)</span>
            <span className="legend-value">
              {stats.pending}
              <span>({formatPct(stats.pending, total)})</span>
            </span>
          </div>
        </div>
      </div>

      <p className="participation-footnote">
        Persentase dihitung dari total akun tercatat pada periode ini — bukan
        turnout seluruh anggota KMK (sistem tidak menggunakan DPT).
      </p>
    </Card>
  );
}
