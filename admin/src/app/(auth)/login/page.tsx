import { Info, LogIn, ShieldCheck, Sprout } from "lucide-react";
import { signInDemo } from "@/lib/auth-actions";
import { Banner, Button } from "@/components/ui";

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
            Panel administrasi SORA membantu KMK menyiapkan periode, jabatan,
            kandidat, allowlist Validator, pemantauan partisipasi, serta
            rekapitulasi agregat secara transparan.
          </p>
        </div>

        <p className="login-footer">© 2026 Keluarga Mahasiswa Katolik ITERA</p>
      </section>

      <section className="login-access">
        <div className="login-box">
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
            pada sistem.
          </p>

          <div style={{ marginTop: 20 }}>
            <Banner tone="info" icon={<Info size={16} />}>
              Saat ini berjalan dalam mode frontend demo lokal (autentikasi
              Supabase aktif pada tahap integrasi backend).
            </Banner>
          </div>

          <form action={signInDemo}>
            <Button className="google-button" type="submit">
              <LogIn size={18} aria-hidden="true" />
              <span>Masuk dengan Google (Demo)</span>
            </Button>
          </form>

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
