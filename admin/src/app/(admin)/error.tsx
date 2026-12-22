"use client";

import { useEffect } from "react";
import { CircleAlert } from "lucide-react";
import { routes } from "@/lib/routes";
import { Button, ButtonLink } from "@/components/ui";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="error-box">
      <div className="error-box-icon error-box-icon-danger" aria-hidden="true">
        <CircleAlert size={26} />
      </div>
      <p className="eyebrow">Terjadi kesalahan</p>
      <h1>Halaman belum dapat dimuat</h1>
      <p className="muted">
        {error.message || "Terjadi kendala saat memuat data. Silakan coba lagi."}
      </p>
      <div className="heading-actions">
        <Button onClick={reset}>Coba lagi</Button>
        <ButtonLink href={routes.dashboard} variant="secondary">
          Kembali ke dashboard
        </ButtonLink>
      </div>
    </div>
  );
}
