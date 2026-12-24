import { notFound, redirect } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  Clock3,
  LockKeyhole,
  Percent,
  Users,
  Vote,
} from "lucide-react";
import { getElection, getStats } from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import {
  Banner,
  ButtonLink,
  Card,
  PageHeading,
  ProgressBar,
  Table,
} from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";
import { ParticipationBar } from "@/components/domain/participation-bar";

function formatTurnout(percent: number): string {
  return `${percent.toFixed(1).replace(".", ",")}%`;
}

export default async function StatisticsPage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const election = await getElection(periodeId);
  if (!election) notFound();
  if (election.status === "DRAFT") {
    return (
      <RouteStateNotice
        title="Periode belum dibuka"
        description="Statistik turnout DPT hanya tersedia setelah periode berstatus OPEN."
        backHref={routes.periode.detail(election.id)}
        backLabel="Kembali ke ringkasan"
      />
    );
  }
  if (election.status === "LOCKED") {
    redirect(routes.periode.arsip(election.id));
  }

  const stats = await getStats(election.id);
  const isOpen = election.status === "OPEN";

  return (
    <>
      <PageHeading
        eyebrow="Statistik turnout DPT"
        title={`Partisipasi periode (${election.status})`}
        description="Pantau persentase turnout nyata terhadap total Daftar Pemilih Tetap beserta rincian per angkatan, fakultas, dan program studi."
      />

      {isOpen ? (
        <Banner tone="warning" icon={<LockKeyhole size={16} />}>
          Perolehan suara per kandidat dikunci selama periode berstatus OPEN.
          Rekapitulasi suara baru tersedia setelah periode ditutup.
        </Banner>
      ) : (
        <Banner tone="success" icon={<Check size={16} />}>
          Periode telah ditutup. Anda sekarang dapat memeriksa rekapitulasi
          hasil agregat dan mengunduh CSV pada tab terkait.
        </Banner>
      )}

      <div className="grid-4">
        <StatCard
          icon={<Users size={18} aria-hidden="true" />}
          label="Total DPT"
          value={String(stats.totalDpt)}
          hint={`Impor: ${stats.importCount} · Susulan: ${stats.validatorAddedCount + stats.adminAddedCount}`}
          accent="brand"
        />
        <StatCard
          icon={<Vote size={18} aria-hidden="true" />}
          label="Sudah memilih"
          value={String(stats.votedCount)}
          hint="Suara berhasil tercatat"
          accent="emerald"
        />
        <StatCard
          icon={<Clock3 size={18} aria-hidden="true" />}
          label="Belum memilih"
          value={String(stats.unvotedCount)}
          hint="Status BELUM_MEMILIH"
          accent="amber"
        />
        <StatCard
          icon={<Percent size={18} aria-hidden="true" />}
          label="Turnout DPT"
          value={formatTurnout(stats.turnoutPercent)}
          hint="VOTED dibagi Total DPT"
          accent="teal"
        />
      </div>

      <ParticipationBar stats={stats} className="section-gap" />

      <div className="grid-2 section-gap">
        <Card className="breakdown-card">
          <div className="card-header">
            <h2>Turnout per Angkatan</h2>
          </div>
          <Table label="Turnout per angkatan">
            <thead>
              <tr>
                <th>Angkatan</th>
                <th className="cell-center">Sudah / Total</th>
                <th className="cell-center" style={{ width: 90 }}>
                  Turnout
                </th>
                <th style={{ width: 120 }}>Progres</th>
              </tr>
            </thead>
            <tbody>
              {stats.byCohort.length === 0 ? (
                <tr>
                  <td colSpan={4} className="cell-empty">
                    Belum ada data DPT.
                  </td>
                </tr>
              ) : (
                stats.byCohort.map((row) => (
                  <tr key={String(row.cohortYear ?? "unknown")}>
                    <td className="tabular-nums">
                      <span className="cell-primary">
                        {row.cohortYear ?? "Tidak tercantum"}
                      </span>
                    </td>
                    <td className="cell-center tabular-nums">
                      {row.votedCount} / {row.totalDpt}
                    </td>
                    <td className="cell-center tabular-nums">
                      {formatTurnout(row.turnoutPercent)}
                    </td>
                    <td>
                      <ProgressBar
                        value={row.votedCount}
                        max={row.totalDpt}
                        label={`Turnout angkatan ${row.cohortYear ?? "tidak tercantum"}`}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </Card>

        <Card className="breakdown-card">
          <div className="card-header">
            <h2>Turnout per Fakultas</h2>
          </div>
          <Table label="Turnout per fakultas">
            <thead>
              <tr>
                <th>Fakultas</th>
                <th className="cell-center">Sudah / Total</th>
                <th className="cell-center" style={{ width: 90 }}>
                  Turnout
                </th>
                <th style={{ width: 120 }}>Progres</th>
              </tr>
            </thead>
            <tbody>
              {stats.byFaculty.length === 0 ? (
                <tr>
                  <td colSpan={4} className="cell-empty">
                    Belum ada data DPT.
                  </td>
                </tr>
              ) : (
                stats.byFaculty.map((row) => (
                  <tr key={row.faculty}>
                    <td>
                      <span className="cell-primary">{row.faculty}</span>
                    </td>
                    <td className="cell-center tabular-nums">
                      {row.votedCount} / {row.totalDpt}
                    </td>
                    <td className="cell-center tabular-nums">
                      {formatTurnout(row.turnoutPercent)}
                    </td>
                    <td>
                      <ProgressBar
                        value={row.votedCount}
                        max={row.totalDpt}
                        label={`Turnout fakultas ${row.faculty}`}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </Card>
      </div>

      <Card className="breakdown-card section-gap">
        <div className="card-header">
          <h2>Turnout per Program Studi</h2>
          <span className="muted" style={{ fontSize: 12 }}>
            Dihitung di server dari daftar DPT periode ini
          </span>
        </div>
        <Table label="Turnout per program studi">
          <thead>
            <tr>
              <th>Program Studi</th>
              <th>Fakultas</th>
              <th className="cell-center">Sudah / Total</th>
              <th className="cell-center" style={{ width: 90 }}>
                Turnout
              </th>
              <th style={{ width: 160 }}>Progres</th>
            </tr>
          </thead>
          <tbody>
            {stats.byStudyProgram.length === 0 ? (
              <tr>
                <td colSpan={5} className="cell-empty">
                  Belum ada data DPT.
                </td>
              </tr>
            ) : (
              stats.byStudyProgram.map((row) => (
                <tr key={`${row.faculty}-${row.studyProgram}`}>
                  <td>
                    <span className="cell-primary">{row.studyProgram}</span>
                  </td>
                  <td>{row.faculty}</td>
                  <td className="cell-center tabular-nums">
                    {row.votedCount} / {row.totalDpt}
                  </td>
                  <td className="cell-center tabular-nums">
                    {formatTurnout(row.turnoutPercent)}
                  </td>
                  <td>
                    <ProgressBar
                      value={row.votedCount}
                      max={row.totalDpt}
                      label={`Turnout prodi ${row.studyProgram}`}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </Table>
      </Card>

      {isOpen ? (
        <Card className="section-gap">
          <h2>Hasil per kandidat terkunci</h2>
          <p className="muted" style={{ marginTop: 6 }}>
            Selama pemungutan suara berlangsung, tally kandidat dan isi surat
            suara tidak dapat diakses maupun diekspor oleh Admin.
          </p>
        </Card>
      ) : (
        <Card className="section-gap">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2>Rekapitulasi & ekspor tersedia</h2>
              <p className="muted" style={{ marginTop: 4 }}>
                Lanjutkan pemeriksaan hasil agregat sebelum mengunci periode
                menjadi arsip.
              </p>
            </div>
            <div className="heading-actions">
              <ButtonLink href={routes.periode.rekap(election.id)} size="sm">
                <span>Lihat rekap</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </ButtonLink>
              <ButtonLink
                href={routes.periode.ekspor(election.id)}
                variant="secondary"
                size="sm"
              >
                <span>Ekspor CSV</span>
              </ButtonLink>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
  accent: "brand" | "amber" | "teal" | "emerald";
}) {
  const iconClass =
    accent === "amber"
      ? "stat-icon stat-icon-warning"
      : accent === "teal"
        ? "stat-icon stat-icon-teal"
        : accent === "emerald"
          ? "stat-icon stat-icon-success"
          : "stat-icon";

  return (
    <Card className={`stat-card stat-card-${accent}`}>
      <div className="stat-card-head">
        <span>{label}</span>
        <span className={iconClass}>{icon}</span>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-hint">{hint}</span>
    </Card>
  );
}
