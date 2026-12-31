import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Info,
  LockKeyhole,
  Pencil,
  Settings2,
  Users,
} from "lucide-react";
import { getElection, getElections } from "@/lib/data/admin-repository";
import { getReadinessChecks } from "@/lib/domain/lifecycle";
import { routes } from "@/lib/routes";
import { Banner, ButtonLink, Card } from "@/components/ui";

export default async function PeriodDetailPage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const [election, allElections] = await Promise.all([
    getElection(periodeId),
    getElections(),
  ]);
  if (!election) notFound();

  const isDraft = election.status === "DRAFT";
  const checks = isDraft ? getReadinessChecks(election, allElections) : [];
  const allReady = checks.length > 0 && checks.every((check) => check.passed);
  const activePositions = election.positions.filter((item) => item.isActive);
  const activeCandidates = activePositions.reduce(
    (sum, position) =>
      sum + position.candidates.filter((candidate) => candidate.isActive).length,
    0,
  );

  return (
    <div className="grid-2">
      <Card className="card-stretch">
        <h2>Ringkasan periode</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          Data setiap periode terisolasi menggunakan{" "}
          <code className="code-pill">{election.id}</code>. Status DPT dan
          suara periode sebelumnya tidak memengaruhi periode ini.
        </p>

        <dl className="meta-list">
          <div className="meta-row">
            <dt>Tahun akademik</dt>
            <dd className="tabular-nums">{election.academicYear}</dd>
          </div>
          <div className="meta-row">
            <dt>Jabatan aktif</dt>
            <dd className="tabular-nums">{activePositions.length}</dd>
          </div>
          <div className="meta-row">
            <dt>Kandidat aktif</dt>
            <dd className="tabular-nums">{activeCandidates}</dd>
          </div>
          <div className="meta-row">
            <dt>Total DPT terdaftar</dt>
            <dd className="tabular-nums">{election.dptCount}</dd>
          </div>
          <div className="meta-row">
            <dt>Dibuat</dt>
            <dd className="tabular-nums">{election.createdAt}</dd>
          </div>
          {election.scheduledOpenAt && (
            <div className="meta-row">
              <dt>Jadwal buka otomatis</dt>
              <dd className="tabular-nums">{election.scheduledOpenAt} WIB</dd>
            </div>
          )}
          {election.openedAt && (
            <div className="meta-row">
              <dt>Dibuka</dt>
              <dd className="tabular-nums">{election.openedAt}</dd>
            </div>
          )}
          {election.closedAt && (
            <div className="meta-row">
              <dt>Ditutup</dt>
              <dd className="tabular-nums">{election.closedAt}</dd>
            </div>
          )}
          {election.lockedAt && (
            <div className="meta-row">
              <dt>Dikunci</dt>
              <dd className="tabular-nums">{election.lockedAt}</dd>
            </div>
          )}
        </dl>

        <div className="card-footer">
          <div className="heading-actions">
            {isDraft && (
              <ButtonLink
                href={routes.periode.ubah(election.id)}
                variant="secondary"
                size="sm"
              >
                <Pencil size={14} aria-hidden="true" />
                <span>Ubah periode</span>
              </ButtonLink>
            )}
            <ButtonLink
              href={routes.periode.dpt(election.id)}
              variant="secondary"
              size="sm"
            >
              <Users size={14} aria-hidden="true" />
              <span>Kelola DPT</span>
            </ButtonLink>
          </div>
        </div>
      </Card>

      <Card className="card-stretch">
        <h2>
          {isDraft ? "Kesiapan membuka pemilu" : "Status konfigurasi & akses"}
        </h2>

        {!isDraft ? (
          <>
            <div style={{ marginTop: 16 }}>
              <Banner
                tone={election.status === "LOCKED" ? "info" : "success"}
                icon={
                  election.status === "LOCKED" ? (
                    <LockKeyhole size={16} aria-hidden="true" />
                  ) : (
                    <Check size={16} aria-hidden="true" />
                  )
                }
              >
                {election.status === "OPEN" &&
                  "Konfigurasi jabatan, kandidat, foto, dan impor massal DPT awal telah dibekukan. Validator/Admin masih dapat menambahkan DPT susulan, sementara perolehan suara dikunci hingga CLOSED."}
                {election.status === "CLOSED" &&
                  "Pemungutan suara dan penambahan DPT susulan telah dihentikan. Rekapitulasi hasil agregat dan ekspor CSV kini tersedia."}
                {election.status === "LOCKED" &&
                  "Periode telah dikunci sebagai arsip historis. Data hanya dapat dibaca dan diekspor melalui operasi normal."}
              </Banner>
            </div>

            <div className="card-footer">
              <div className="heading-actions">
                {election.status === "OPEN" && (
                  <ButtonLink
                    href={routes.periode.statistik(election.id)}
                    variant="secondary"
                    size="sm"
                  >
                    <span>Buka statistik turnout</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </ButtonLink>
                )}
                {election.status === "CLOSED" && (
                  <>
                    <ButtonLink
                      href={routes.periode.rekap(election.id)}
                      size="sm"
                    >
                      <span>Lihat rekapitulasi</span>
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </ButtonLink>
                    <ButtonLink
                      href={routes.periode.ekspor(election.id)}
                      variant="secondary"
                      size="sm"
                    >
                      <span>Ekspor CSV</span>
                    </ButtonLink>
                  </>
                )}
                {election.status === "LOCKED" && (
                  <ButtonLink
                    href={routes.periode.arsip(election.id)}
                    variant="secondary"
                    size="sm"
                  >
                    <span>Buka arsip</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </ButtonLink>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="checklist">
              {checks.map((check) => (
                <div
                  key={check.id}
                  className={`check-row ${check.passed ? "check-row-ok" : "check-row-warn"}`}
                >
                  {check.passed ? (
                    <Check size={16} className="check-ok" aria-hidden="true" />
                  ) : (
                    <CircleAlert
                      size={16}
                      className="check-warn"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <strong>{check.label}</strong>
                    <small>{check.detail}</small>
                  </div>
                </div>
              ))}
            </div>

            {election.dptCount === 0 && (
              <div style={{ marginTop: 14 }}>
                <Banner tone="info" icon={<Info size={16} />}>
                  Disarankan mengimpor DPT awal sebelum membuka periode agar
                  pemilih terdaftar dapat langsung masuk bilik suara.
                </Banner>
              </div>
            )}

            <div className="card-footer">
              <span
                className={allReady ? "badge badge-open" : "badge badge-warning"}
              >
                {allReady ? "Siap dibuka" : "Belum siap dibuka"}
              </span>
              <ButtonLink
                href={routes.periode.jabatan(election.id)}
                variant="secondary"
                size="sm"
              >
                <Settings2 size={14} aria-hidden="true" />
                <span>Kelola jabatan & kandidat</span>
              </ButtonLink>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
