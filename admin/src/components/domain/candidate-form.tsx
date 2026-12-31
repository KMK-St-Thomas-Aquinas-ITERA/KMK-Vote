"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import { CircleAlert, ImagePlus, Trash2, UserRound } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { createCandidateAction, updateCandidateAction } from "@/lib/actions";
import type { ActionState } from "@/lib/domain/types";
import { Banner, Button, ButtonLink, Input, Textarea } from "@/components/ui";

const initialState: ActionState = {};
const CANDIDATE_PHOTOS_BUCKET = "candidate-photos";
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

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
    photoPath?: string;
    photoUrl?: string;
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
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeExisting, setRemoveExisting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const displayedPhotoUrl =
    previewUrl ?? (!removeExisting ? (defaultValues?.photoUrl ?? null) : null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES[file.type]) {
      setFileError("Format foto harus JPG, PNG, atau WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      setFileError("Ukuran foto maksimal 5 MB.");
      event.target.value = "";
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setRemoveExisting(false);
  }

  function clearPhoto() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setRemoveExisting(true);
    setFileError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFileError(null);
    const formData = new FormData(event.currentTarget);

    if (selectedFile) {
      const ext = ALLOWED_TYPES[selectedFile.type] ?? "jpg";
      const objectPath = `${electionId}/${crypto.randomUUID()}.${ext}`;
      setIsUploading(true);
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from(CANDIDATE_PHOTOS_BUCKET)
        .upload(objectPath, selectedFile, {
          contentType: selectedFile.type,
          upsert: false,
        });
      setIsUploading(false);

      if (uploadError) {
        const isRlsDenied = uploadError.message
          ?.toLowerCase()
          .includes("row-level security");
        setFileError(
          isRlsDenied
            ? "Foto kandidat hanya dapat diunggah atau diubah saat periode masih berstatus DRAFT."
            : uploadError.message ||
                "Gagal mengunggah foto kandidat ke Supabase Storage.",
        );
        return;
      }

      formData.set("photoPath", objectPath);
      formData.delete("removePhoto");
    } else if (removeExisting) {
      formData.set("removePhoto", "true");
      formData.delete("photoPath");
    }

    startTransition(() => {
      formAction(formData);
    });
  }

  const busy = isPending || isUploading;

  return (
    <form onSubmit={handleSubmit} className="form-grid">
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
            {displayedPhotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={displayedPhotoUrl} alt="Pratinjau foto kandidat" />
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
                <span>{displayedPhotoUrl ? "Ganti foto" : "Pilih foto"}</span>
              </label>
              {displayedPhotoUrl && (
                <Button variant="ghost" size="sm" onClick={clearPhoto}>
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
              {selectedFile
                ? `Siap diunggah: ${selectedFile.name}`
                : "Format JPG, PNG, atau WebP (maks. 5 MB). Disimpan di bucket candidate-photos dan dibekukan setelah OPEN."}
            </span>
            {fileError && (
              <span className="field-error" role="alert">
                {fileError}
              </span>
            )}
          </div>
        </div>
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
        <Button type="submit" disabled={busy}>
          {isUploading
            ? "Mengunggah foto..."
            : isPending
              ? "Menyimpan..."
              : mode === "create"
                ? "Simpan kandidat"
                : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}
