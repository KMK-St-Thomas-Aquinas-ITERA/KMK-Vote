"use client";

import { useId, useRef, useState, useTransition } from "react";
import { CircleAlert, LockKeyhole, Radio, X } from "lucide-react";
import { transitionElectionAction } from "@/lib/actions";
import type { ElectionStatus, ReadinessCheck } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { Banner, Button, ButtonLink } from "@/components/ui";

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
  status,
  openBlockingChecks = [],
}: {
  id: string;
  status: ElectionStatus;
  openBlockingChecks?: ReadinessCheck[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (status === "LOCKED") return null;

  const next: NextStatus =
    status === "DRAFT" ? "OPEN" : status === "OPEN" ? "CLOSED" : "LOCKED";
  const meta = copy[next];
  const isOpenBlocked = next === "OPEN" && openBlockingChecks.length > 0;
  const needsPositionSetup = openBlockingChecks.some(
    (check) => check.id === "min-position" || check.id === "min-candidate",
  );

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

  return (
    <>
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
    </>
  );
}
