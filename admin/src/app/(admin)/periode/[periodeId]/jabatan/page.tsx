import { notFound } from "next/navigation";
import { LockKeyhole, Pencil, Plus } from "lucide-react";
import { getElection } from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import {
  Badge,
  Banner,
  ButtonLink,
  Card,
  EmptyState,
  PageHeading,
} from "@/components/ui";
import {
  DeleteCandidateButton,
  DeletePositionButton,
} from "@/components/domain/config-delete-buttons";

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default async function PositionsPage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const election = await getElection(periodeId);
  if (!election) notFound();
  const editable = election.status === "DRAFT";
  const sortedPositions = [...election.positions].sort(
    (a, b) => a.displayOrder - b.displayOrder,
  );

  return (
    <>
      <PageHeading
        eyebrow="Konfigurasi"
        title="Jabatan & kandidat"
        description="Semua jabatan aktif wajib diisi tepat satu kandidat oleh pemilih. Konfigurasi hanya dapat diubah saat DRAFT."
        actions={
          editable ? (
            <ButtonLink href={routes.periode.jabatanBaru(election.id)}>
              <Plus size={16} aria-hidden="true" />
              <span>Tambah jabatan</span>
            </ButtonLink>
          ) : undefined
        }
      />

      {!editable && (
        <Banner tone="info" icon={<LockKeyhole size={16} />}>
          Konfigurasi jabatan, kandidat, dan foto dibekukan karena periode
          berstatus {election.status}. Data ditampilkan sebagai baca saja.
        </Banner>
      )}

      {sortedPositions.length === 0 ? (
        <EmptyState
          title="Belum ada jabatan"
          description="Tambahkan minimal satu jabatan pemilihan agar periode ini dapat dibuka."
          action={
            editable ? (
              <ButtonLink href={routes.periode.jabatanBaru(election.id)}>
                <Plus size={16} aria-hidden="true" />
                <span>Tambah jabatan pertama</span>
              </ButtonLink>
            ) : undefined
          }
        />
      ) : (
        sortedPositions.map((position) => (
          <Card className="position-card" key={position.id}>
            <div className="position-head">
              <div className="position-title-group">
                <span className="position-order" title="Urutan tampil">
                  #{String(position.displayOrder).padStart(2, "0")}
                </span>
                <div className="position-title-meta">
                  <h3>
                    <span>{position.name}</span>
                    {!position.isActive && (
                      <Badge status="inactive">Nonaktif</Badge>
                    )}
                  </h3>
                  <small className="tabular-nums">
                    {position.candidates.length} kandidat terdaftar ·{" "}
                    {position.candidates.filter((c) => c.isActive).length} aktif
                  </small>
                </div>
              </div>

              {editable && (
                <div className="position-actions">
                  <ButtonLink
                    href={routes.periode.jabatanUbah(election.id, position.id)}
                    variant="ghost"
                    size="sm"
                  >
                    <Pencil size={14} aria-hidden="true" />
                    <span>Ubah jabatan</span>
                  </ButtonLink>
                  <ButtonLink
                    href={routes.periode.kandidatBaru(election.id, position.id)}
                    variant="secondary"
                    size="sm"
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>Kandidat</span>
                  </ButtonLink>
                  <DeletePositionButton
                    electionId={election.id}
                    positionId={position.id}
                    positionName={position.name}
                  />
                </div>
              )}
            </div>

            <div className="position-body">
              {position.candidates.length === 0 ? (
                <div className="position-empty">
                  <span>
                    Belum ada kandidat untuk jabatan ini. Minimal satu kandidat
                    aktif wajib tersedia sebelum periode dibuka.
                  </span>
                  {editable && (
                    <ButtonLink
                      href={routes.periode.kandidatBaru(
                        election.id,
                        position.id,
                      )}
                      variant="secondary"
                      size="sm"
                    >
                      <Plus size={14} aria-hidden="true" />
                      <span>Tambah kandidat</span>
                    </ButtonLink>
                  )}
                </div>
              ) : (
                <div className="candidate-grid">
                  {position.candidates.map((candidate) => (
                    <div className="candidate-card" key={candidate.id}>
                      <div className="candidate-photo">
                        {candidate.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={candidate.photoUrl}
                            alt={`Foto ${candidate.name}`}
                          />
                        ) : (
                          <span aria-hidden="true">
                            {getInitials(candidate.name)}
                          </span>
                        )}
                      </div>
                      <div className="candidate-body">
                        <div className="candidate-head">
                          <div>
                            <h4>{candidate.name}</h4>
                            <span className="candidate-number tabular-nums">
                              {candidate.number
                                ? `Nomor urut ${candidate.number}`
                                : "Tanpa nomor urut"}
                            </span>
                          </div>
                          <Badge
                            status={candidate.isActive ? "active" : "inactive"}
                          >
                            {candidate.isActive ? "Aktif" : "Nonaktif"}
                          </Badge>
                        </div>
                        <p className="candidate-desc">
                          {candidate.profile || "Belum ada deskripsi profil."}
                        </p>
                        {candidate.vision && (
                          <p className="candidate-vision">
                            Visi: {candidate.vision}
                          </p>
                        )}
                        {editable && (
                          <div className="candidate-actions">
                            <ButtonLink
                              href={routes.periode.kandidatUbah(
                                election.id,
                                position.id,
                                candidate.id,
                              )}
                              variant="secondary"
                              size="sm"
                            >
                              <Pencil size={13} aria-hidden="true" />
                              <span>Ubah</span>
                            </ButtonLink>
                            <DeleteCandidateButton
                              electionId={election.id}
                              positionId={position.id}
                              candidateId={candidate.id}
                              candidateName={candidate.name}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        ))
      )}
    </>
  );
}
