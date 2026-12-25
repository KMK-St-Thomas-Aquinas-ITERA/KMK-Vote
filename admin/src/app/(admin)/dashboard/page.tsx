import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CalendarRange,
  Clock3,
  Layers,
  LockKeyhole,
  Percent,
  Plus,
  ScrollText,
  UserCheck,
  Users,
  Vote,
} from "lucide-react";
import {
  getActiveOpenElection,
  getAudits,
  getElections,
  getStaff,
  getStats,
} from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeading,
} from "@/components/ui";
import { ParticipationBar } from "@/components/domain/participation-bar";

function formatTurnout(percent: number): string {
  return `${percent.toFixed(1).replace(".", ",")}%`;
}

export default async function DashboardPage() {
  const [elections, active, staff, audits] = await Promise.all([
    getElections(),
    getActiveOpenElection(),
    getStaff(),
    getAudits(),
  ]);
  const stats = active ? await getStats(active.id) : undefined;
  const validators = staff.filter((member) => member.role === "VALIDATOR");
  const activeValidators = validators.filter((member) => member.isActive).length;
  const recentAudits = audits.slice(0, 4);

  const draftCount = elections.filter((e) => e.status === "DRAFT").length;
  const closedCount = elections.filter((e) => e.status === "CLOSED").length;
  const lockedCount = elections.filter((e) => e.status === "LOCKED").length;

  return (
    <>
      <PageHeading
        eyebrow="Dashboard"
        title="Ringkasan administrasi"
        description="Pantau status periode pemilu, kesiapan konfigurasi, dan tingkat partisipasi (turnout DPT) secara langsung."
        actions={
          <ButtonLink href={routes.periode.baru}>
            <Plus size={16} aria-hidden="true" />
            <span>Buat periode</span>
          </ButtonLink>
        }
      />

      {active && stats ? (
        <>
          <section className="card active-banner" aria-label="Periode aktif">
            <div className="active-banner-meta">
              <span className="hero-live-pill">
                <span className="hero-live-dot" aria-hidden="true" />
                <span>Sedang Berlangsung · OPEN</span>
              </span>
              <h2>{active.name}</h2>
              <p>
                Pemungutan suara DPT otomatis aktif berjalan. Konfigurasi
                jabatan, kandidat, foto, dan impor awal DPT dibekukan.
              </p>
              <div className="hero-meta-strip">
                <span className="hero-meta-chip">
                  <CalendarDays size={13} aria-hidden="true" />
                  <span>TA {active.academicYear}</span>
                </span>
                <span className="hero-meta-chip tabular-nums">
                  <Layers size={13} aria-hidden="true" />
                  <span>
                    {active.positions.filter((p) => p.isActive).length} jabatan
                    aktif
                  </span>
                </span>
                <span className="hero-meta-chip">
                  <LockKeyhole size={13} aria-hidden="true" />
                  <span>Konfigurasi dibekukan</span>
                </span>
              </div>
            </div>
            <div className="active-banner-actions">
              <ButtonLink
                href={routes.periode.dpt(active.id)}
                variant="hero-ghost"
              >
                <span>Kelola DPT</span>
              </ButtonLink>
              <ButtonLink
                href={routes.periode.statistik(active.id)}
                variant="hero-ghost"
              >
                <span>Statistik</span>
              </ButtonLink>
              <ButtonLink
                href={routes.periode.detail(active.id)}
                variant="hero-primary"
              >
                <span>Kelola periode</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </ButtonLink>
            </div>
          </section>

          <div className="grid-4 section-gap">
            <StatCard
              label="Total DPT"
              value={String(stats.totalDpt)}
              hint={`Impor: ${stats.importCount} · Susulan: ${stats.validatorAddedCount + stats.adminAddedCount}`}
              accent="brand"
              icon={<Users size={18} aria-hidden="true" />}
            />
            <StatCard
              label="Sudah memilih"
              value={String(stats.votedCount)}
              hint="Status VOTED (suara tercatat)"
              accent="emerald"
              icon={<Vote size={18} aria-hidden="true" />}
            />
            <StatCard
              label="Belum memilih"
              value={String(stats.unvotedCount)}
              hint="Status BELUM_MEMILIH"
              accent="amber"
              icon={<Clock3 size={18} aria-hidden="true" />}
            />
            <StatCard
              label="Turnout DPT"
              value={formatTurnout(stats.turnoutPercent)}
              hint="Rasio VOTED / Total DPT"
              accent="teal"
              icon={<Percent size={18} aria-hidden="true" />}
            />
          </div>

          <ParticipationBar stats={stats} className="section-gap" />
        </>
      ) : (
        <EmptyState
          icon={<CalendarRange size={22} aria-hidden="true" />}
          title="Tidak ada periode berstatus OPEN"
          description="Buka salah satu periode DRAFT yang sudah siap atau buat periode pemilu baru untuk mulai pemungutan suara."
          action={
            <div className="heading-actions">
              <ButtonLink href={routes.periode.list} variant="secondary">
                Lihat daftar periode
              </ButtonLink>
              <ButtonLink href={routes.periode.baru}>Buat periode baru</ButtonLink>
            </div>
          }
        />
      )}

      <div className="grid-2 section-gap">
        <Card className="card-stretch">
          <div className="card-header">
            <h2>Daftar periode</h2>
            <ButtonLink href={routes.periode.list} variant="ghost" size="sm">
              <span>Lihat semua</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </ButtonLink>
          </div>
          <div className="mini-list">
            {elections.slice(0, 4).map((election) => {
              const targetHref =
                election.status === "LOCKED"
                  ? routes.periode.arsip(election.id)
                  : routes.periode.detail(election.id);
              return (
                <Link
                  key={election.id}
                  href={targetHref}
                  className="mini-list-row"
                >
                  <div className="mini-list-main">
                    <strong>{election.name}</strong>
                    <span>
                      {election.academicYear} · {election.positions.length}{" "}
                      jabatan · {election.dptCount} DPT
                    </span>
                  </div>
                  <Badge status={election.status}>{election.status}</Badge>
                </Link>
              );
            })}
          </div>
        </Card>

        <Card className="card-stretch">
          <div className="card-header">
            <h2>Ringkasan operasional</h2>
            <ButtonLink href={routes.audit} variant="ghost" size="sm">
              <ScrollText size={14} aria-hidden="true" />
              <span>Audit Log</span>
            </ButtonLink>
          </div>
          <dl className="meta-list">
            <div className="meta-row">
              <dt>Periode DRAFT</dt>
              <dd className="tabular-nums">{draftCount}</dd>
            </div>
            <div className="meta-row">
              <dt>Periode CLOSED</dt>
              <dd className="tabular-nums">{closedCount}</dd>
            </div>
            <div className="meta-row">
              <dt>Periode LOCKED (arsip)</dt>
              <dd className="tabular-nums">{lockedCount}</dd>
            </div>
            <div className="meta-row">
              <dt>Validator aktif</dt>
              <dd className="tabular-nums">
                {activeValidators} / {validators.length}
              </dd>
            </div>
            <div className="meta-row">
              <dt>Aktivitas audit terbaru</dt>
              <dd>{recentAudits[0]?.action ?? "—"}</dd>
            </div>
          </dl>
          <div className="card-footer">
            <ButtonLink
              href={routes.validator.list}
              variant="secondary"
              size="sm"
            >
              <UserCheck size={14} aria-hidden="true" />
              <span>Kelola Staf & Validator</span>
            </ButtonLink>
          </div>
        </Card>
      </div>
    </>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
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
