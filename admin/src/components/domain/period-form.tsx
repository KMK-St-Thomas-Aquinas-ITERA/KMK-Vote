"use client";

import { useActionState } from "react";
import { CircleAlert } from "lucide-react";
import { createElectionAction, updateElectionAction } from "@/lib/actions";
import type { ActionState } from "@/lib/domain/types";
import { Banner, Button, ButtonLink, Input } from "@/components/ui";

const initialState: ActionState = {};

export function PeriodForm({
  mode,
  electionId,
  defaultName = "",
  defaultAcademicYear = "",
  cancelHref,
}: {
  mode: "create" | "edit";
  electionId?: string;
  defaultName?: string;
  defaultAcademicYear?: string;
  cancelHref: string;
}) {
  const action =
    mode === "edit" && electionId
      ? updateElectionAction.bind(null, electionId)
      : createElectionAction;
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="form-grid">
      {state.error && (
        <Banner tone="error" icon={<CircleAlert size={16} />}>
          {state.error}
        </Banner>
      )}

      <Input
        name="name"
        label="Nama periode"
        placeholder="Contoh: Pemilu KMK 2027/2028"
        defaultValue={defaultName}
        required
      />

      <Input
        name="academicYear"
        label="Tahun akademik"
        placeholder="Contoh: 2027/2028"
        hint="Harus unik untuk setiap periode pemilu."
        defaultValue={defaultAcademicYear}
        required
      />

      <div className="form-actions">
        <ButtonLink href={cancelHref} variant="secondary">
          Batal
        </ButtonLink>
        <Button type="submit" disabled={isPending}>
          {isPending
            ? "Menyimpan..."
            : mode === "create"
              ? "Simpan sebagai DRAFT"
              : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}
