import { Suspense } from "react";
import { ShieldAlert } from "lucide-react";
import { routes } from "@/lib/routes";
import { ButtonLink } from "@/components/ui";
import { DeniedEmailNotice } from "@/components/domain/denied-email-notice";

export default function AccessDeniedPage() {
  return (
    <main className="minimal-page">
      <div className="error-box">
        <div
          className="error-box-icon error-box-icon-danger"
          aria-hidden="true"
        >
          <ShieldAlert size={26} />
        </div>
        <p className="eyebrow">403 — Akses ditolak</p>
        <h1>Izin Admin/Main diperlukan</h1>
        <p className="muted">
          Akun ini tidak terdaftar sebagai Admin/Main aktif pada daftar akses
          staf SORA KMK.
        </p>
        <Suspense fallback={null}>
          <DeniedEmailNotice />
        </Suspense>
        <div className="heading-actions">
          <ButtonLink href={routes.login} variant="secondary">
            Kembali ke halaman login
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
