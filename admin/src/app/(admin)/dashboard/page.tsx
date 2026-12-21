import Link from "next/link";
import {
  ArrowUpRight,
  CalendarRange,
  ClipboardCheck,
  Clock3,
  LockKeyhole,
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
} from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeading,
} from "@/components/ui";

export default function DashboardPage() {
  const elections = getElections();
  const active = getActiveOpenElection();
  const stats = active ? getStats(active.id) : undefined;
  const validators = getStaff().filter((member) => member.role === "VALIDATOR");
  const activeValidators = validators.filter((member) => member.isActive).length;
  const recentAudits = getAudits().slice(0, 4);

  const draftCount = elections.filter((e) => e.status === "DRAFT").length;
  const closedCount = elections.filter((e) => e.status === "CLOSED").length;
  const lockedCount = elections.filter((e) => e.status === "LOCKED").length;

  return (
    <>
      <PageHeading
        eyebrow="Dashboard"
        title="Ringkasan administrasi"
        description="Pantau status periode pemilu, kesiapan konfigurasi, dan statistik partisipasi secara ringkas."
        actions={
          <ButtonLink href={routes.periode.baru}>
            <Plus size={16} aria-hidden="true" />
            <span>Buat periode</span>
          </ButtonLink>
        }
      />

      {active && stats ? (
        <>
          <Card className="active-banner">
            <div className="active-banner-meta">
              <Badge status="OPEN">OPEN</Badge>
              <h2>{active.name}</h2>
              <p className="muted">
                Tahun akademik {active.academicYear} · Konfigurasi jabatan dan
                kandidat dibekukan selama periode berlangsung.
              </p>
            </div>
            <div className="active-banner-actions">
              <ButtonLink
                href={routes.periode.statistik(active.id)}
                variant="secondary"
              >
                <span>Statistik</span>
              </ButtonLink>
              <ButtonLink href={routes.periode.detail(active.id)}>
                <span>Kelola periode</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </ButtonLink>
            </div>
          </Card>

          <div className="grid-4 section-gap">
            <StatCard
              label="Total partisipan"
              value={stats.totalParticipants}
              hint="Akun tercatat pada periode ini (tanpa DPT)"
              icon={<Users size={17} aria-hidden="true" />}
            />
            <StatCard
              label="PENDING"
              value={stats.pending}
              hint="Menunggu verifikasi Validator"
              tone="warning"
              icon={<Clock3 size={17} aria-hidden="true" />}
            />
            <StatCard
              label="VALIDATED"
              value={stats.validatedNotVoted}
              hint="Tervalidasi, belum memberikan suara"
              icon={<ClipboardCheck size={17} aria-hidden="true" />}
            />
            <StatCard
              label="VOTED"
              value={stats.voted}
              hint="Sudah berhasil memberikan suara"
              tone="success"
              icon={<Vote size={17} aria-hidden="true" />}
            />
          </div>
        </>
      ) : (
        <EmptyState
          icon={<CalendarRange size={22} aria-hidden="true" />}
          title="Tidak ada periode berstatus OPEN"
          description="Buka salah satu periode DRAFT yang sudah siap atau buat periode pemilu baru untuk mulai menerima partisipan."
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
        <Card>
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
                      jabatan
                    </span>
                  </div>
                  <Badge status={election.status}>
                    {election.status === "LOCKED" && (
                      <LockKeyhole size={11} aria-hidden="true" />
                    )}
                    <span>{election.status}</span>
                  </Badge>
                </Link>
              );
            })}
          </div>
        </Card>

        <Card>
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
          <div style={{ marginTop: 18 }}>
            <ButtonLink
              href={routes.validator.list}
              variant="secondary"
              size="sm"
            >
              <UserCheck size={14} aria-hidden="true" />
              <span>Kelola Validator</span>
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
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  icon: React.ReactNode;
  tone?: "warning" | "success";
}) {
  const iconClass = tone ? `stat-icon stat-icon-${tone}` : "stat-icon";
  return (
    <Card className="stat-card">
      <div className="stat-card-head">
        <span>{label}</span>
        <span className={iconClass}>{icon}</span>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-hint">{hint}</span>
    </Card>
  );
}
