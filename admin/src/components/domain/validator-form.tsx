"use client";

import { useActionState } from "react";
import { CircleAlert } from "lucide-react";
import { createStaffAction } from "@/lib/actions";
import type { ActionState } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { Banner, Button, ButtonLink, Input } from "@/components/ui";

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

      <Input
        name="email"
        label="Email Validator"
        type="email"
        autoComplete="email"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="validator@kmk.itera.ac.id"
        hint="Email akan dinormalisasi ke huruf kecil. Penambahan ke allowlist tidak membuat akun autentikasi otomatis."
        required
      />

      <div className="form-actions">
        <ButtonLink href={routes.validator.list} variant="secondary">
          Batal
        </ButtonLink>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Menyimpan..." : "Simpan Validator"}
        </Button>
      </div>
    </form>
  );
}
