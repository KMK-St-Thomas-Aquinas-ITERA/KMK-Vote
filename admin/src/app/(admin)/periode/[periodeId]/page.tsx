import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  LockKeyhole,
  Pencil,
  Settings2,
} from "lucide-react";
import { getElection, getElections } from "@/lib/data/mock-repository";
import { getReadinessChecks } from "@/lib/domain/lifecycle";
import { routes } from "@/lib/routes";
import { Banner, ButtonLink, Card } from "@/components/ui";

export default async function PeriodDetailPage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();

  const allElections = getElections();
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
          <code className="code-pill">{election.id}</code>. Riwayat periode
          sebelumnya tidak memengaruhi kelayakan pemilih periode ini.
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
            <dt>Dibuat</dt>
            <dd className="tabular-nums">{election.createdAt}</dd>
          </div>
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

        {isDraft && (
          <div className="card-footer">
            <ButtonLink
              href={routes.periode.ubah(election.id)}
              variant="secondary"
              size="sm"
            >
              <Pencil size={14} aria-hidden="true" />
              <span>Ubah informasi periode</span>
            </ButtonLink>
          </div>
        )}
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
                  "Konfigurasi jabatan, kandidat, dan foto telah dibekukan selama periode OPEN. Admin hanya dapat melihat statistik partisipasi."}
                {election.status === "CLOSED" &&
                  "Voting dan validasi baru telah dihentikan. Rekapitulasi hasil agregat dan ekspor CSV kini tersedia."}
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
                    <span>Buka statistik partisipasi</span>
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
