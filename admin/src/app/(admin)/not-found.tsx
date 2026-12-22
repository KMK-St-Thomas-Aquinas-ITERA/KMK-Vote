import { FileQuestion } from "lucide-react";
import { routes } from "@/lib/routes";
import { ButtonLink } from "@/components/ui";

export default function AdminNotFound() {
  return (
    <div className="error-box">
      <div className="error-box-icon" aria-hidden="true">
        <FileQuestion size={26} />
      </div>
      <p className="eyebrow">404</p>
      <h1>Data tidak ditemukan</h1>
      <p className="muted">
        Periode, jabatan, atau kandidat yang diminta tidak tersedia.
      </p>
      <div className="heading-actions">
        <ButtonLink href={routes.periode.list} variant="secondary">
          Kembali ke daftar periode
        </ButtonLink>
      </div>
    </div>
  );
}
