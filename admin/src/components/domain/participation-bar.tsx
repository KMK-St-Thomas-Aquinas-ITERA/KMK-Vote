import type { ParticipationStats } from "@/lib/domain/types";
import { Card } from "@/components/ui";

function formatPct(value: number, total: number): string {
  if (total <= 0) return "0,0%";
  return `${((value / total) * 100).toFixed(1).replace(".", ",")}%`;
}

export function ParticipationBar({
  stats,
  title = "Tingkat partisipasi (turnout DPT)",
  className = "",
}: {
  stats: ParticipationStats;
  title?: string;
  className?: string;
}) {
  const total = stats.totalDpt;
  const votedPct = total > 0 ? (stats.votedCount / total) * 100 : 0;
  const unvotedPct = total > 0 ? (stats.unvotedCount / total) * 100 : 0;

  return (
    <Card className={`participation-card ${className}`.trim()}>
      <div className="participation-head">
        <h2>{title}</h2>
        <span className="participation-total">
          Denominator: <strong>{total}</strong> mahasiswa DPT terdaftar
        </span>
      </div>

      <div
        className="participation-track"
        role="img"
        aria-label={`Turnout DPT: ${stats.votedCount} sudah memilih, ${stats.unvotedCount} belum memilih dari ${total} pemilih tetap`}
      >
        {votedPct > 0 && (
          <span
            className="participation-seg participation-seg-voted"
            style={{ width: `${votedPct}%` }}
            title={`Sudah memilih (VOTED): ${stats.votedCount} (${formatPct(stats.votedCount, total)})`}
          />
        )}
        {unvotedPct > 0 && (
          <span
            className="participation-seg participation-seg-pending"
            style={{ width: `${unvotedPct}%` }}
            title={`Belum memilih: ${stats.unvotedCount} (${formatPct(stats.unvotedCount, total)})`}
          />
        )}
      </div>

      <div className="participation-legend">
        <div className="participation-legend-item">
          <span className="legend-dot legend-dot-voted" aria-hidden="true" />
          <div className="legend-meta">
            <span className="legend-label">VOTED (Sudah memilih)</span>
            <span className="legend-value">
              {stats.votedCount}
              <span>({formatPct(stats.votedCount, total)})</span>
            </span>
          </div>
        </div>
        <div className="participation-legend-item">
          <span className="legend-dot legend-dot-pending" aria-hidden="true" />
          <div className="legend-meta">
            <span className="legend-label">BELUM_MEMILIH</span>
            <span className="legend-value">
              {stats.unvotedCount}
              <span>({formatPct(stats.unvotedCount, total)})</span>
            </span>
          </div>
        </div>
      </div>

      <div className="dpt-source-strip tabular-nums">
        <span>
          DPT Awal (IMPORT): <strong>{stats.importCount}</strong>
        </span>
        <span>
          Susulan Validator: <strong>{stats.validatorAddedCount}</strong>
        </span>
        <span>
          Susulan Admin: <strong>{stats.adminAddedCount}</strong>
        </span>
      </div>

      <p className="participation-footnote">
        Persentase dihitung langsung dari jumlah pemilih yang telah mengirim
        suara dibagi total Daftar Pemilih Tetap ({total}) pada periode ini.
      </p>
    </Card>
  );
}
