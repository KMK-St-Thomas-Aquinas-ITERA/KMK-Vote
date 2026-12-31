"use client";

import { useActionState } from "react";
import { CircleAlert } from "lucide-react";
import { createElectionAction, updateElectionAction } from "@/lib/actions";
import { buildAcademicYearOptions } from "@/lib/domain/academic-year";
import type { ActionState } from "@/lib/domain/types";
import { Banner, Button, ButtonLink, Input, Select } from "@/components/ui";

const initialState: ActionState = {};

export function PeriodForm({
  mode,
  electionId,
  defaultName = "",
  defaultAcademicYear = "",
  defaultScheduledOpenAt = "",
  startYear,
  cancelHref,
}: {
  mode: "create" | "edit";
  electionId?: string;
  defaultName?: string;
  defaultAcademicYear?: string;
  defaultScheduledOpenAt?: string;
  startYear: number;
  cancelHref: string;
}) {
  const action =
    mode === "edit" && electionId
      ? updateElectionAction.bind(null, electionId)
      : createElectionAction;
  const [state, formAction, isPending] = useActionState(action, initialState);
  const normalizedDefaultAcademicYear = defaultAcademicYear.trim();
  const academicYearOptions = buildAcademicYearOptions(
    startYear,
    normalizedDefaultAcademicYear,
  );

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

      <Select
        name="academicYear"
        label="Tahun akademik"
        hint="Harus unik untuk setiap periode pemilu."
        defaultValue={normalizedDefaultAcademicYear}
        required
      >
        <option value="" disabled>
          Pilih tahun akademik
        </option>
        {academicYearOptions.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </Select>

      <Input
        type="datetime-local"
        name="scheduledOpenAt"
        label="Jadwal buka otomatis (WIB, opsional)"
        hint="Kosongkan jika ingin membuka periode secara manual. Saat waktu tiba, sistem otomatis membuka periode jika syarat kesiapan sudah terpenuhi."
        defaultValue={defaultScheduledOpenAt}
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
