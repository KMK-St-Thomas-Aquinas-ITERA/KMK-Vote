"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { CircleAlert, ImagePlus, Info, Trash2, UserRound } from "lucide-react";
import { createCandidateAction, updateCandidateAction } from "@/lib/actions";
import type { ActionState } from "@/lib/domain/types";
import { Banner, Button, ButtonLink, Input, Textarea } from "@/components/ui";

const initialState: ActionState = {};
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function CandidateForm({
  mode,
  electionId,
  positionId,
  candidateId,
  defaultValues,
  cancelHref,
}: {
  mode: "create" | "edit";
  electionId: string;
  positionId: string;
  candidateId?: string;
  defaultValues?: {
    name?: string;
    number?: number;
    profile?: string;
    vision?: string;
    mission?: string;
    workProgram?: string;
    isActive?: boolean;
  };
  cancelHref: string;
}) {
  const action =
    mode === "edit" && candidateId
      ? updateCandidateAction.bind(null, electionId, positionId, candidateId)
      : createCandidateAction.bind(null, electionId, positionId);
  const [state, formAction, isPending] = useActionState(action, initialState);

  const fileInputId = useId();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setFileError("Format foto harus JPG, PNG, atau WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      setFileError("Ukuran foto maksimal 2 MB.");
      event.target.value = "";
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    setFileName(file.name);
  }

  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setFileName(null);
    setFileError(null);
  }

  return (
    <form action={formAction} className="form-grid">
      {state.error && (
        <Banner tone="error" icon={<CircleAlert size={16} />}>
          {state.error}
        </Banner>
      )}

      <div className="form-row-2">
        <Input
          name="name"
          label="Nama kandidat"
          placeholder="Contoh: Maria Lestari"
          defaultValue={defaultValues?.name ?? ""}
          required
        />
        <Input
          name="number"
          label="Nomor urut (opsional)"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          placeholder="Contoh: 1"
          defaultValue={defaultValues?.number ?? ""}
          hint="Unik pada jabatan ini."
        />
      </div>

      <div className="field">
        <span className="field-label">Foto kandidat</span>
        <div className="upload-box">
          <div className="upload-preview">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Pratinjau foto kandidat" />
            ) : (
              <UserRound size={26} aria-hidden="true" />
            )}
          </div>
          <div className="upload-meta">
            <div className="upload-actions">
              <label
                htmlFor={fileInputId}
                className="button button-secondary button-sm"
                style={{ cursor: "pointer" }}
              >
                <ImagePlus size={14} aria-hidden="true" />
                <span>{previewUrl ? "Ganti foto" : "Pilih foto"}</span>
              </label>
              {previewUrl && (
                <Button variant="ghost" size="sm" onClick={clearPreview}>
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Hapus</span>
                </Button>
              )}
              <input
                id={fileInputId}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="upload-file-input"
                onChange={handleFileChange}
              />
            </div>
            <span className="field-hint">
              {fileName
                ? `Pratinjau lokal: ${fileName}`
                : "Format JPG, PNG, atau WebP (maks. 2 MB)."}
            </span>
            {fileError && (
              <span className="field-error" role="alert">
                {fileError}
              </span>
            )}
          </div>
        </div>
        <Banner tone="info" icon={<Info size={16} />}>
          Penyimpanan foto ke Supabase Storage akan diaktifkan pada tahap
          integrasi backend. Saat periode dibuka, perubahan foto akan dibekukan.
        </Banner>
      </div>

      <Textarea
        name="profile"
        label="Profil singkat"
        placeholder="Tuliskan latar belakang singkat kandidat..."
        defaultValue={defaultValues?.profile ?? ""}
      />
      <Textarea
        name="vision"
        label="Visi"
        placeholder="Tuliskan visi kandidat..."
        defaultValue={defaultValues?.vision ?? ""}
      />
      <Textarea
        name="mission"
        label="Misi"
        placeholder="Tuliskan poin-poin misi kandidat..."
        defaultValue={defaultValues?.mission ?? ""}
      />
      <Textarea
        name="workProgram"
        label="Program kerja"
        placeholder="Tuliskan rencana program kerja utama..."
        defaultValue={defaultValues?.workProgram ?? ""}
      />

      {mode === "edit" && (
        <label className="checkbox-row">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={defaultValues?.isActive ?? true}
          />
          <span>
            Kandidat aktif (hanya kandidat aktif yang dihitung untuk kesiapan
            pembukaan pemilu).
          </span>
        </label>
      )}

      <div className="form-actions">
        <ButtonLink href={cancelHref} variant="secondary">
          Batal
        </ButtonLink>
        <Button type="submit" disabled={isPending}>
          {isPending
            ? "Menyimpan..."
            : mode === "create"
              ? "Simpan kandidat"
              : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}
