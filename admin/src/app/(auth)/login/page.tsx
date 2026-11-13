import { LogIn, ShieldCheck, Sprout } from "lucide-react";
import { signInDemo } from "@/lib/auth-actions";
import { Button } from "@/components/ui";

export default function LoginPage() {
  return <main className="login-page"><section className="login-intro"><div className="brand"><span className="brand-mark"><Sprout size={24} /></span><div><strong>SORA</strong><small>KMK ITERA</small></div></div><div className="login-copy"><p className="eyebrow">ADMIN / MAIN</p><h1>Mengelola pemilu dengan jernih dan terarah.</h1><p>Panel administrasi SORA membantu KMK menyiapkan periode, kandidat, validator, dan rekapitulasi dengan alur yang transparan.</p></div><p className="muted">© 2026 Keluarga Mahasiswa Katolik ITERA</p></section><section className="login-access"><div className="login-box"><p className="eyebrow">SELAMAT DATANG KEMBALI</p><h1>Masuk ke panel Admin</h1><p className="muted">Gunakan akun Google yang telah didaftarkan sebagai Admin/Main.</p><form action={signInDemo}><Button className="google-button" type="submit"><LogIn size={20} /> Masuk dengan Google</Button></form><div className="access-note"><ShieldCheck size={20} /> Akses hanya tersedia untuk akun Admin/Main yang terdaftar.</div></div></section></main>;
}
