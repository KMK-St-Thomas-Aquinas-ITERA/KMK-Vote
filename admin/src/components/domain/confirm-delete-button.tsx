"use client";

import { useId, useRef, useState, useTransition } from "react";
import { CircleAlert, Trash2, X } from "lucide-react";
import type { TransitionResult } from "@/lib/domain/types";
import { Banner, Button } from "@/components/ui";

export function ConfirmDeleteButton({
  title,
  description,
  ariaLabel,
  buttonLabel,
  onConfirm,
}: {
  title: string;
  description: string;
  ariaLabel: string;
  buttonLabel?: string;
  onConfirm: () => Promise<TransitionResult>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setError(null);
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    if (isPending) return;
    dialogRef.current?.close();
    setError(null);
  }

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const result = await onConfirm();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      dialogRef.current?.close();
    });
  }

  return (
    <>
      {buttonLabel ? (
        <Button
          variant="danger"
          size="sm"
          aria-label={ariaLabel}
          onClick={openDialog}
        >
          <Trash2 size={14} aria-hidden="true" />
          <span>{buttonLabel}</span>
        </Button>
      ) : (
        <button
          type="button"
          className="icon-button icon-button-danger"
          aria-label={ariaLabel}
          title={ariaLabel}
          onClick={openDialog}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      )}

      <dialog
        ref={dialogRef}
        className="modal-dialog"
        aria-labelledby={titleId}
        onCancel={(event) => {
          if (isPending) {
            event.preventDefault();
          } else {
            setError(null);
          }
        }}
      >
        <div className="modal-header">
          <div className="modal-icon modal-icon-danger" aria-hidden="true">
            <Trash2 size={20} />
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

        <h1 id={titleId}>{title}</h1>
        <p className="muted">{description}</p>

        {error && (
          <Banner tone="error" icon={<CircleAlert size={16} />}>
            {error}
          </Banner>
        )}

        <div className="modal-actions">
          <Button
            variant="secondary"
            disabled={isPending}
            autoFocus
            onClick={closeDialog}
          >
            Batal
          </Button>
          <Button
            variant="danger-solid"
            disabled={isPending}
            onClick={handleConfirm}
          >
            {isPending ? "Menghapus..." : "Hapus"}
          </Button>
        </div>
      </dialog>
    </>
  );
}
