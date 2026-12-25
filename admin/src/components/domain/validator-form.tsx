"use client";

import { useActionState } from "react";
import { CircleAlert } from "lucide-react";
import { createStaffAction } from "@/lib/actions";
import type { ActionState } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import {
  Banner,
  Button,
  ButtonLink,
  Input,
  Select,
  Textarea,
} from "@/components/ui";

const initialState: ActionState = {};

export function ValidatorForm() {
  const [state, formAction, isPending] = useActionState(
    createStaffAction,
    initialState,
  );

  return (
    <form action={formAction} className="form-grid">
      {state.error && (
        <Banner tone="error" icon={<CircleAlert size={16} />}>
          {state.error}
        </Banner>
      )}

      <div className="form-row-2">
        <Input
          name="email"
          label="Email Staf"
          type="email"
          autoComplete="email"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="validator@student.itera.ac.id"
          hint="Email otomatis dinormalisasi ke huruf kecil."
          required
        />

        <Select
          name="role"
          label="Role"
          defaultValue="VALIDATOR"
          hint="VALIDATOR hanya dapat memantau DPT & menambah DPT susulan."
          required
        >
          <option value="VALIDATOR">VALIDATOR</option>
          <option value="ADMIN">ADMIN</option>
        </Select>
      </div>

      <Textarea
        name="reason"
        label="Catatan penugasan (opsional)"
        placeholder="Contoh: Panitia meja registrasi DPT susulan hari-H"
      />

      <div className="form-actions">
        <ButtonLink href={routes.validator.list} variant="secondary">
          Batal
        </ButtonLink>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Menyimpan..." : "Simpan Staf"}
        </Button>
      </div>
    </form>
  );
}
