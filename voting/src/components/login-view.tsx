"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, CheckCircle2, LogIn, Mail, Vote } from "lucide-react";
import { Banner, Button } from "@/components/ui";
import { Footer, Logo } from "@/components/app-shell";
import { signInWithGoogle } from "@/lib/voting/api";
import { INVALID_EMAIL_MESSAGE } from "@/lib/voting/identity";

// Parameter URL bisa diisi siapa saja; tampilkan hanya bila memang berbentuk alamat email.
const EMAIL_SHAPE = /^[^\s@<>]{1,64}@[a-z0-9.-]{1,100}$/i;

const VOTING_STEPS = [
  {
    step: "01",
    icon: Mail,
    title: "Masuk dengan email ITERA",
    detail: "Gunakan akun Google @student.itera.ac.id milikmu.",
  },
  {
    step: "02",
    icon: Vote,
    title: "Pilih kandidat",
    detail: "Lihat visi dan misi kandidat, lalu pilih calon yang ingin dipilih.",
  },
  {
    step: "03",
    icon: CheckCircle2,
    title: "Konfirmasi suara anda",
    detail: "Periksa kembali pilihanmu lalu kirim. Suaramu rahasia dan hanya bisa dikirim satu kali.",
  },
] as const;

export function LoginView({
  fallbackError,
  onPreviewLogin,
}: {
  fallbackError?: "invalid_email" | null;
  /** Hanya dipakai di /sora/preview agar klik tombol tidak memicu Google OAuth */
  onPreviewLogin?: () => void;
}) {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const errorParam = searchParams.get("error") ?? fallbackError ?? null;
  const emailParam = searchParams.get("email");
  const attemptedEmail = emailParam && EMAIL_SHAPE.test(emailParam) ? emailParam : null;

  const queryError =
    errorParam === "invalid_email"
      ? INVALID_EMAIL_MESSAGE
      : errorParam === "oauth_failed"
        ? "Gagal masuk dengan Google. Silakan coba lagi."
        : null;

  const error = actionError ?? queryError;

  async function login() {
    if (onPreviewLogin) {
      onPreviewLogin();
      return;
    }
    setLoading(true);
    setActionError(null);
    const result = await signInWithGoogle();
    if (!result.ok) {
      setActionError(result.message);
      setLoading(false);
    }
    // Jika ok, browser sedang diarahkan oleh Supabase ke Google OAuth.
  }

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Header khas kmk.ukm.itera.ac.id */}
      <header className="sticky top-0 z-10 border-b border-line bg-gradient-to-r from-header to-header-end/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-5 sm:h-[70px] sm:px-6">
          <Logo subtitle="Institut Teknologi Sumatera" />
          <a
            href="https://kmk.ukm.itera.ac.id/"
            className="inline-flex items-center gap-1.5 rounded-control px-3 py-2 text-xs font-bold text-ink transition-colors hover:bg-gold/70 sm:text-sm"
          >
            <span>Website KMK</span>
            <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
          </a>
        </div>
      </header>

      {/* Konten utama hangat & cerah mengikuti WelcomeSection kmk.ukm.itera.ac.id */}
      <main className="sora-enter mx-auto flex w-full max-w-5xl flex-1 items-center px-5 py-10 sm:px-6 sm:py-14">
        <div className="grid w-full items-center gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12">
          {/* Kolom kiri: sambutan & panduan 3 langkah */}
          <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-2.5">
              <p className="text-xs font-bold text-maroon sm:text-sm">
                SORA KMK · Pemilihan Raya KMK ITERA
              </p>
              <h1 className="font-serif text-3xl font-bold leading-[1.14] tracking-[-0.02em] text-ink sm:text-4xl lg:text-[42px]">
                Gunakan hak pilihmu untuk KMK yang lebih baik
              </h1>
              <div className="mt-1 h-1 w-20 rounded-full bg-coral" aria-hidden />
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-2 sm:text-base">
                Bilik suara online resmi KMK St. Thomas Aquinas ITERA. Masuk dengan email mahasiswa ITERA milikmu untuk memilih dengan cepat, mudah, dan rahasia.
              </p>
            </div>

            {/* Alur 3 langkah terpadu dengan garis penghubung vertikal */}
            <div className="paper-card rounded-card border border-line bg-surface p-5 sm:p-6">
              <div className="border-b border-line pb-3.5">
                <p className="font-serif text-sm font-bold text-ink">Alur pemungutan suara</p>
              </div>
              <ol className="mt-4 flex flex-col">
                {VOTING_STEPS.map((item, idx) => {
                  const Icon = item.icon;
                  const isLast = idx === VOTING_STEPS.length - 1;
                  return (
                    <li key={item.step} className="relative flex gap-3.5 pb-5 last:pb-0">
                      {!isLast && (
                        <span
                          className="absolute top-10 bottom-1 left-[19px] w-0.5 rounded-full bg-gradient-to-b from-coral/60 to-line"
                          aria-hidden
                        />
                      )}
                      <span
                        className="relative z-10 grid size-10 shrink-0 place-items-center rounded-full border border-line bg-header text-gold-ink"
                        aria-hidden
                      >
                        <Icon className="size-[18px]" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-coral-ink tabular-nums">
                            Langkah {item.step}
                          </span>
                        </div>
                        <p className="text-sm font-bold leading-snug text-ink">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-2">{item.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>

          {/* Kolom kanan: kartu masuk bilik suara */}
          <section className="w-full">
            <div className="paper-card rounded-card border border-line border-t-[3px] border-t-coral bg-surface p-6 sm:p-8">
              <div className="flex items-center gap-3.5">
                <span
                  className="grid size-12 shrink-0 place-items-center rounded-full bg-header text-gold-ink"
                  aria-hidden
                >
                  <Vote className="size-5" strokeWidth={1.75} />
                </span>
                <div>
                  <p className="text-xs font-bold text-maroon">Bilik suara online</p>
                  <h2 className="font-serif text-2xl font-bold leading-tight text-ink">
                    Masuk untuk memilih
                  </h2>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-ink-2">
                Klik tombol di bawah, lalu pilih akun Google mahasiswa ITERA milikmu untuk masuk ke surat suara.
              </p>

              {error && (
                <div className="mt-5">
                  <Banner tone="error">{error}</Banner>
                </div>
              )}

              <div className="mt-6 flex flex-col gap-3">
                <Button variant="primary" onClick={login} loading={loading} className="min-h-12 w-full">
                  {!loading && <LogIn className="size-4" strokeWidth={1.75} aria-hidden />}
                  Masuk dengan Google ITERA
                </Button>
                {attemptedEmail && errorParam === "invalid_email" ? (
                  <p className="text-xs font-bold text-danger wrap-anywhere">
                    Email yang dicoba: {attemptedEmail}
                  </p>
                ) : (
                  <p className="text-center text-xs text-ink-3">
                    Wajib memakai email berakhiran @student.itera.ac.id
                  </p>
                )}
              </div>

              <div className="mt-6 border-t border-line pt-4 text-center text-xs text-ink-2">
                <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
                  <Mail className="size-3.5 shrink-0 text-gold-ink" strokeWidth={1.75} aria-hidden />
                  <span>Mengalami kendala saat masuk? Hubungi</span>
                  <a
                    href="mailto:kmkvoting@gmail.com"
                    className="font-bold text-coral-ink underline-offset-2 hover:underline"
                  >
                    kmkvoting@gmail.com
                  </a>
                </span>
              </div>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
