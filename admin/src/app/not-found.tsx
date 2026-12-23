import { FileQuestion } from "lucide-react";
import { routes } from "@/lib/routes";
import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="minimal-page">
      <div className="error-box">
        <div className="error-box-icon" aria-hidden="true">
          <FileQuestion size={26} />
        </div>
        <p className="eyebrow">404</p>
        <h1>Halaman tidak ditemukan</h1>
        <p className="muted">Alamat yang kamu buka tidak tersedia di panel ini.</p>
        <div className="heading-actions">
          <ButtonLink href={routes.dashboard}>Kembali ke dashboard</ButtonLink>
        </div>
      </div>
    </main>
  );
}
