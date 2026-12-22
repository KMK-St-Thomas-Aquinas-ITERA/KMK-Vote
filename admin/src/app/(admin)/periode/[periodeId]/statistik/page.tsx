import { notFound, redirect } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  Clock3,
  LockKeyhole,
  UserCheck,
  Users,
  Vote,
} from "lucide-react";
import { getElection, getStats } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Banner, ButtonLink, Card, PageHeading } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";
import { ParticipationBar } from "@/components/domain/participation-bar";

export default async function StatisticsPage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  if (election.status === "DRAFT") {
    return (
      <RouteStateNotice
        title="Periode belum dibuka"
        description="Statistik partisipasi hanya tersedia setelah periode berstatus OPEN."
        backHref={routes.periode.detail(election.id)}
        backLabel="Kembali ke ringkasan"
      />
    );
  }
  if (election.status === "LOCKED") {
    redirect(routes.periode.arsip(election.id));
  }

  const stats = getStats(election.id) ?? {
    totalParticipants: 0,
    pending: 0,
    validatedNotVoted: 0,
    voted: 0,
  };
  const isOpen = election.status === "OPEN";

  return (
    <>
      <PageHeading
        eyebrow="Statistik partisipasi"
        title={`Partisipasi periode (${election.status})`}
        description="Empat angka agregat administratif. Sistem tidak menggunakan DPT sehingga tidak menampilkan persentase turnout seluruh anggota."
      />

      {isOpen ? (
        <Banner tone="warning" icon={<LockKeyhole size={16} />}>
          Perolehan suara per kandidat dikunci selama periode berstatus OPEN.
          Rekapitulasi baru tersedia setelah periode ditutup.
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
          label="Total partisipan"
          value={stats.totalParticipants}
          hint="Akun unik yang tercatat"
          accent="brand"
        />
        <StatCard
          icon={<Clock3 size={18} aria-hidden="true" />}
          label="PENDING"
          value={stats.pending}
          hint="Belum diverifikasi Validator"
          accent="amber"
        />
        <StatCard
          icon={<UserCheck size={18} aria-hidden="true" />}
          label="VALIDATED"
          value={stats.validatedNotVoted}
          hint="Tervalidasi, belum memilih"
          accent="teal"
        />
        <StatCard
          icon={<Vote size={18} aria-hidden="true" />}
          label="VOTED"
          value={stats.voted}
          hint="Suara berhasil tercatat"
          accent="emerald"
        />
      </div>

      <ParticipationBar stats={stats} className="section-gap" />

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
  value: number;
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
