import { Suspense } from "react";
import {
  LockKeyhole,
  ShieldCheck,
  SlidersHorizontal,
  Sprout,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { AdminLoginButton } from "@/components/domain/admin-login-button";

export default function LoginPage() {
  return (
    <main className="login-page">
      <section className="login-intro">
        <div className="brand">
          <span className="brand-mark">
            <Sprout size={20} aria-hidden="true" />
          </span>
          <div>
            <strong>SORA</strong>
            <small>KMK ITERA</small>
          </div>
        </div>

        <div className="login-copy">
          <p className="eyebrow">Panel Admin / Main</p>
          <h1>Mengelola pemilu dengan jernih dan terarah.</h1>
          <p>
            Pusat kendali pemilihan digital Keluarga Mahasiswa Katolik ITERA
            untuk menyiapkan periode, jabatan, kandidat, impor DPT awal,
            allowlist Validator, serta rekapitulasi agregat yang transparan.
          </p>

          <ul className="login-features">
            <li>
              <span className="login-feature-icon" aria-hidden="true">
                <SlidersHorizontal size={15} />
              </span>
              <span>
                Konfigurasi jabatan, kandidat, foto, dan impor DPT awal khusus
                pada status DRAFT.
              </span>
            </li>
            <li>
              <span className="login-feature-icon" aria-hidden="true">
                <ShieldCheck size={15} />
              </span>
              <span>
                Allowlist staf & Validator (DPT susulan) dan audit tindakan
                administratif yang terpantau.
              </span>
            </li>
            <li>
              <span className="login-feature-icon" aria-hidden="true">
                <LockKeyhole size={15} />
              </span>
              <span>
                Pemisahan ketat data DPT dari isi surat suara anonim dan ekspor
                CSV terpisah.
              </span>
            </li>
          </ul>
        </div>

        <p className="login-footer">© 2026 Keluarga Mahasiswa Katolik ITERA</p>
      </section>

      <section className="login-access">
        <div className="login-theme-wrap">
          <ThemeToggle />
        </div>
        <div className="login-card">
          <div className="brand login-mobile-brand">
            <span className="brand-mark">
              <Sprout size={20} aria-hidden="true" />
            </span>
            <div>
              <strong>SORA</strong>
              <small>KMK ITERA</small>
            </div>
          </div>

          <p className="eyebrow">Selamat datang kembali</p>
          <h1>Masuk ke panel Admin</h1>
          <p className="muted">
            Gunakan akun Google yang telah terdaftar sebagai Admin/Main aktif
            pada allowlist staf SORA KMK.
          </p>

          <Suspense
            fallback={
              <div className="skeleton" style={{ height: 46, marginTop: 24 }} />
            }
          >
            <AdminLoginButton />
          </Suspense>

          <div className="access-note">
            <ShieldCheck size={18} aria-hidden="true" />
            <span>
              Tidak ada pendaftaran Admin publik. Akses hanya diberikan untuk
              email Admin/Main yang di-bootstrap secara terkontrol.
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
