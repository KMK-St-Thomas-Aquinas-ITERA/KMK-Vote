"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, LockKeyhole, Radio, Trash2, X } from "lucide-react";
import { deleteElectionAction, transitionElectionAction } from "@/lib/actions";
import type { ElectionStatus, ReadinessCheck } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { Banner, Button, ButtonLink, Input } from "@/components/ui";

type NextStatus = "OPEN" | "CLOSED" | "LOCKED";

const copy: Record<
  NextStatus,
  {
    actionLabel: string;
    heading: string;
    description: string;
    notice: string;
    tone: "info" | "warning";
    submitVariant: "primary" | "danger-solid";
    destructive: boolean;
  }
> = {
  OPEN: {
    actionLabel: "Buka pemilu",
    heading: "Buka periode pemilu?",
    description:
      "Periode akan mulai menerima pemilih DPT otomatis dan penambahan DPT susulan oleh Validator/Admin. Konfigurasi jabatan, kandidat, foto, serta impor massal DPT awal akan dibekukan.",
    notice:
      "Pastikan tidak ada periode OPEN lain, setiap jabatan aktif memiliki minimal satu kandidat aktif, dan DPT awal sudah diimpor.",
    tone: "info",
    submitVariant: "primary",
    destructive: false,
  },
  CLOSED: {
    actionLabel: "Tutup pemilu",
    heading: "Tutup periode pemilu?",
    description:
      "Pengiriman suara dan penambahan DPT susulan akan langsung dihentikan. Rekap agregat dan ekspor CSV akan dibuka untuk Admin.",
    notice:
      "Transisi bersifat satu arah. Periode CLOSED tidak dapat dibuka kembali melalui antarmuka normal.",
    tone: "warning",
    submitVariant: "danger-solid",
    destructive: true,
  },
  LOCKED: {
    actionLabel: "Kunci periode",
    heading: "Kunci periode sebagai arsip?",
    description:
      "Seluruh data periode ini (konfigurasi, DPT, dan rekap hasil) akan bersifat read-only melalui operasi normal.",
    notice:
      "Pastikan pemeriksaan akhir hasil dan ekspor laporan sudah selesai sebelum mengunci periode.",
    tone: "warning",
    submitVariant: "danger-solid",
    destructive: true,
  },
};

export function LifecycleActions({
  id,
  name,
  status,
  openBlockingChecks = [],
}: {
  id: string;
  name: string;
  status: ElectionStatus;
  openBlockingChecks?: ReadinessCheck[];
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const deleteTitleId = useId();
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [deleteNameInput, setDeleteNameInput] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  const canTransition = status !== "LOCKED";
  const canDelete = status === "DRAFT" || status === "CLOSED" || status === "LOCKED";
  const next: NextStatus =
    status === "DRAFT" ? "OPEN" : status === "OPEN" ? "CLOSED" : "LOCKED";
  const meta = copy[next];
  const isOpenBlocked = next === "OPEN" && openBlockingChecks.length > 0;
  const needsPositionSetup = openBlockingChecks.some(
    (check) => check.id === "min-position" || check.id === "min-candidate",
  );
  const nameMatches = deleteNameInput.trim() === name.trim();
  const reasonValid = deleteReason.trim().length >= 3;

  function openDialog() {
    setError(null);
    setConfirmed(false);
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    if (isPending) return;
    dialogRef.current?.close();
    setError(null);
    setConfirmed(false);
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await transitionElectionAction(id, next);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      dialogRef.current?.close();
      setConfirmed(false);
    });
  }

  function openDeleteDialog() {
    setDeleteNameInput("");
    setDeleteReason("");
    setDeleteError(null);
    deleteDialogRef.current?.showModal();
  }

  function closeDeleteDialog() {
    if (isDeleting) return;
    deleteDialogRef.current?.close();
    setDeleteError(null);
  }

  function submitDelete() {
    setDeleteError(null);
    startDeleteTransition(async () => {
      const result = await deleteElectionAction(id, deleteReason);
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }
      deleteDialogRef.current?.close();
      router.replace(routes.periode.list);
      router.refresh();
    });
  }

  return (
    <>
      {canTransition && (
        <Button
          variant={next === "OPEN" ? "primary" : "danger"}
          onClick={openDialog}
        >
          {next === "LOCKED" ? (
            <LockKeyhole size={15} aria-hidden="true" />
          ) : (
            <Radio size={15} aria-hidden="true" />
          )}
          <span>{meta.actionLabel}</span>
        </Button>
      )}

      {canDelete && (
        <Button variant="danger" onClick={openDeleteDialog}>
          <Trash2 size={15} aria-hidden="true" />
          <span>Hapus periode</span>
        </Button>
      )}

      {canTransition && (
        <dialog
          ref={dialogRef}
          className="modal-dialog"
          aria-labelledby={titleId}
          onCancel={(event) => {
            if (isPending) {
              event.preventDefault();
            } else {
              setError(null);
              setConfirmed(false);
            }
          }}
        >
          {isOpenBlocked ? (
            <>
              <div className="modal-header">
                <div className="modal-icon modal-icon-danger" aria-hidden="true">
                  <CircleAlert size={22} />
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Tutup dialog"
                  onClick={closeDialog}
                >
                  <X size={18} />
                </button>
              </div>

              <h1 id={titleId}>Periode belum dapat dibuka</h1>
              <p className="muted">
                Lengkapi syarat berikut terlebih dahulu sebelum membuka periode
                pemilu:
              </p>

              <div className="checklist">
                {openBlockingChecks.map((check) => (
                  <div key={check.id} className="check-row check-row-warn">
                    <CircleAlert
                      size={16}
                      className="check-warn"
                      aria-hidden="true"
                    />
                    <div>
                      <strong>{check.label}</strong>
                      <small>{check.detail}</small>
                    </div>
                  </div>
                ))}
              </div>

              <div className="modal-actions">
                {needsPositionSetup && (
                  <ButtonLink
                    href={routes.periode.jabatan(id)}
                    variant="secondary"
                    onClick={closeDialog}
                  >
                    Kelola jabatan & kandidat
                  </ButtonLink>
                )}
                <Button variant="primary" autoFocus onClick={closeDialog}>
                  Tutup
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="modal-header">
                <div
                  className={`modal-icon ${meta.destructive ? "modal-icon-danger" : ""}`.trim()}
                  aria-hidden="true"
                >
                  {next === "LOCKED" ? (
                    <LockKeyhole size={22} />
                  ) : (
                    <Radio size={22} />
                  )}
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Tutup dialog"
                  disabled={isPending}
                  onClick={closeDialog}
                >
                  <X size={18} />
                </button>
              </div>

              <h1 id={titleId}>{meta.heading}</h1>
              <p className="muted">{meta.description}</p>

              <Banner tone={meta.tone} icon={<CircleAlert size={16} />}>
                {meta.notice}
              </Banner>

              {error && (
                <Banner tone="error" icon={<CircleAlert size={16} />}>
                  {error}
                </Banner>
              )}

              {next === "LOCKED" && (
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(event) => setConfirmed(event.target.checked)}
                  />
                  <span>
                    Saya memahami bahwa data periode akan dikunci dan bersifat
                    read-only melalui operasi normal.
                  </span>
                </label>
              )}

              <div className="modal-actions">
                <Button
                  variant="secondary"
                  disabled={isPending}
                  autoFocus={meta.destructive}
                  onClick={closeDialog}
                >
                  Batal
                </Button>
                <Button
                  variant={meta.submitVariant}
                  disabled={isPending || (next === "LOCKED" && !confirmed)}
                  onClick={submit}
                >
                  {isPending ? "Memproses..." : meta.actionLabel}
                </Button>
              </div>
            </>
          )}
        </dialog>
      )}

      {canDelete && (
        <dialog
          ref={deleteDialogRef}
          className="modal-dialog"
          aria-labelledby={deleteTitleId}
          onCancel={(event) => {
            if (isDeleting) {
              event.preventDefault();
            } else {
              setDeleteError(null);
            }
          }}
        >
          <div className="modal-header">
            <div className="modal-icon modal-icon-danger" aria-hidden="true">
              <Trash2 size={22} />
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Tutup dialog"
              disabled={isDeleting}
              onClick={closeDeleteDialog}
            >
              <X size={18} />
            </button>
          </div>

          <h1 id={deleteTitleId}>Hapus periode permanen?</h1>
          <p className="muted">
            Seluruh data periode <strong>{name}</strong> (jabatan, kandidat,
            DPT, dan surat suara) akan dihapus permanen. Jejak penghapusan tetap
            tercatat di log audit.
          </p>

          <Banner tone="warning" icon={<CircleAlert size={16} />}>
            Tindakan ini tidak dapat dibatalkan. Setelah dihapus, nama periode
            dan tahun akademiknya dapat digunakan kembali.
          </Banner>

          {deleteError && (
            <Banner tone="error" icon={<CircleAlert size={16} />}>
              {deleteError}
            </Banner>
          )}

          <div className="form-grid" style={{ marginTop: 12 }}>
            <Input
              name="confirmName"
              label={`Ketik "${name}" untuk konfirmasi`}
              placeholder={name}
              value={deleteNameInput}
              onChange={(event) => setDeleteNameInput(event.target.value)}
              disabled={isDeleting}
              autoComplete="off"
            />
            <Input
              name="deleteReason"
              label="Alasan penghapusan"
              placeholder="Contoh: Membersihkan periode uji coba sebelum hari-H"
              value={deleteReason}
              onChange={(event) => setDeleteReason(event.target.value)}
              disabled={isDeleting}
              required
            />
          </div>

          <div className="modal-actions">
            <Button
              variant="secondary"
              disabled={isDeleting}
              autoFocus
              onClick={closeDeleteDialog}
            >
              Batal
            </Button>
            <Button
              variant="danger-solid"
              disabled={isDeleting || !nameMatches || !reasonValid}
              onClick={submitDelete}
            >
              {isDeleting ? "Menghapus..." : "Hapus permanen"}
            </Button>
          </div>
        </dialog>
      )}
    </>
  );
}
