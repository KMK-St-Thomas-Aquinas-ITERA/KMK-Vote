"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Check, LockKeyhole, LogIn, ShieldCheck } from "lucide-react";
import { Banner, Button } from "@/components/ui";
import { Footer, Logo } from "@/components/app-shell";
import { signInWithGoogle } from "@/lib/voting/api";
import { INVALID_EMAIL_MESSAGE } from "@/lib/voting/identity";

// Parameter URL bisa diisi siapa saja; tampilkan hanya bila memang berbentuk alamat email.
const EMAIL_SHAPE = /^[^\s@<>]{1,64}@[a-z0-9.-]{1,100}$/i;

const VOTING_STEPS = [
  {
    step: "1",
    title: "Masuk dengan email ITERA",
    detail: "Gunakan akun Google @student.itera.ac.id milikmu",
  },
  {
    step: "2",
    title: "Otomatis cek daftar pemilih",
    detail: "NIM kamu dicocokkan langsung dengan daftar anggota KMK",
  },
  {
    step: "3",
    title: "Pilih kandidat & kirim suara",
    detail: "Pilihanmu rahasia dan hanya bisa dikirim satu kali",
  },
] as const;

export function LoginView({ fallbackError }: { fallbackError?: "invalid_email" | null }) {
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
    <div className="flex min-h-dvh flex-col bg-canvas lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      {/* Panel kiri: identitas resmi KMK St. Thomas Aquinas ITERA */}
      <section className="flex flex-col justify-between bg-brand px-6 py-8 text-surface sm:px-10 sm:py-10 lg:px-14 lg:py-12">
        <div className="mx-auto flex w-full max-w-md flex-col gap-8 lg:mx-0 lg:max-w-lg">
          <div className="flex items-center justify-between gap-4">
            <Logo inverted />
            <a
              href="https://kmk.ukm.itera.ac.id/"
              className="inline-flex items-center gap-1 text-xs font-bold text-gold/90 hover:text-gold transition-colors"
            >
              <span>Web KMK</span>
              <ArrowUpRight className="size-3.5" strokeWidth={1.75} aria-hidden />
            </a>
          </div>

          <div className="flex flex-col gap-4 pt-2 lg:pt-8">
            <p className="text-xs font-bold text-gold">
              Pemilihan Raya · KMK St. Thomas Aquinas ITERA
            </p>
            <h1 className="font-serif text-4xl font-bold leading-[1.1] tracking-[-0.02em] text-surface sm:text-[44px]">
              Pilih pemimpin KMK berikutnya
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-surface/85 sm:text-[15px]">
              Gunakan hak pilihmu dengan mudah, cepat, dan rahasia. Satu mahasiswa hanya dapat memberikan satu suara.
            </p>
          </div>

          {/* Panduan 3 langkah mudah dipahami */}
          <div className="hidden rounded-card border border-gold/20 bg-brand-deep/75 p-5 lg:block">
            <div className="flex items-center justify-between border-b border-gold/15 pb-3">
              <span className="text-xs font-bold text-gold">Cara memilih (3 langkah)</span>
              <span className="inline-flex items-center gap-1.5 rounded-tag bg-coral/20 px-2 py-0.5 text-xs font-bold text-gold">
                <LockKeyhole className="size-3.5" strokeWidth={1.75} aria-hidden />
                Rahasia
              </span>
            </div>
            <ol className="mt-4 flex flex-col gap-4">
              {VOTING_STEPS.map((item) => (
                <li key={item.step} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-tag bg-coral text-xs font-bold tabular-nums text-surface">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-surface">{item.title}</p>
                    <p className="text-xs leading-relaxed text-surface/75">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <p className="mt-8 hidden text-xs text-surface/65 lg:block">
          © 2026 · KMK St. Thomas Aquinas · Institut Teknologi Sumatera
        </p>
      </section>

      {/* Panel kanan: kartu masuk Google ITERA */}
      <main className="sora-enter flex flex-1 flex-col justify-between px-5 py-8 sm:px-8 lg:justify-center lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <div className="paper-card rounded-card border border-line border-t-[3px] border-t-coral bg-surface p-6 sm:p-8">
            <div className="flex flex-col gap-2">
              <p className="text-xs font-bold text-coral-ink">Bilik suara online</p>
              <h2 className="font-serif text-[26px] font-bold leading-tight tracking-[-0.02em] text-ink">
                Masuk untuk memilih
              </h2>
              <p className="text-sm leading-relaxed text-ink-2">
                Klik tombol di bawah, lalu pilih akun Google mahasiswa ITERA milikmu.
              </p>
            </div>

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
                <p className="text-xs text-ink-3">
                  Wajib memakai email berakhiran @student.itera.ac.id
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5">
              <div className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-coral-ink" strokeWidth={1.75} aria-hidden />
                <span>
                  Pilihanmu bersifat rahasia. Panitia hanya melihat apakah kamu sudah memilih, bukan siapa yang kamu pilih.
                </span>
              </div>
              <div className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-2">
                <Check className="mt-0.5 size-4 shrink-0 text-success" strokeWidth={1.75} aria-hidden />
                <span>Jika NIM kamu belum terdaftar, kamu bisa melapor ke panitia/Validator untuk dibantu.</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 lg:hidden">
          <Footer />
        </div>
      </main>
    </div>
  );
}
