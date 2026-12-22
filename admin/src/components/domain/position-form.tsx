"use client";

import { useActionState } from "react";
import { CircleAlert } from "lucide-react";
import { createPositionAction, updatePositionAction } from "@/lib/actions";
import type { ActionState } from "@/lib/domain/types";
import { Banner, Button, ButtonLink, Input } from "@/components/ui";

const initialState: ActionState = {};

export function PositionForm({
  mode,
  electionId,
  positionId,
  defaultName = "",
  defaultDisplayOrder,
  defaultIsActive = true,
  cancelHref,
}: {
  mode: "create" | "edit";
  electionId: string;
  positionId?: string;
  defaultName?: string;
  defaultDisplayOrder: number;
  defaultIsActive?: boolean;
  cancelHref: string;
}) {
  const action =
    mode === "edit" && positionId
      ? updatePositionAction.bind(null, electionId, positionId)
      : createPositionAction.bind(null, electionId);
  const [state, formAction, isPending] = useActionState(action, initialState);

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
          label="Nama jabatan"
          placeholder="Contoh: Ketua Umum"
          defaultValue={defaultName}
          required
        />
        <Input
          name="displayOrder"
          label="Urutan tampil"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          defaultValue={defaultDisplayOrder}
          hint="Urutan pada surat suara."
          required
        />
      </div>

      {mode === "edit" && (
        <label className="checkbox-row">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={defaultIsActive}
          />
          <span>
            Aktif pada surat suara (setiap jabatan aktif wajib diisi tepat satu
            kandidat oleh pemilih).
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
              ? "Simpan jabatan"
              : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}
