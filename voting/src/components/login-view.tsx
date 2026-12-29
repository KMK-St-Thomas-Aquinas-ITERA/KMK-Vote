"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, LockKeyhole, LogIn, ShieldCheck } from "lucide-react";
import { Banner, Button } from "@/components/ui";
import { Footer, Logo } from "@/components/app-shell";
import { signInWithGoogle } from "@/lib/voting/api";
import { INVALID_EMAIL_MESSAGE } from "@/lib/voting/identity";

// Parameter URL bisa diisi siapa saja; tampilkan hanya bila memang berbentuk alamat email.
const EMAIL_SHAPE = /^[^\s@<>]{1,64}@[a-z0-9.-]{1,100}$/i;

const BALLOT_GUARANTEES = [
  {
    step: "01",
    title: "Akun mahasiswa ITERA",
    detail: "Masuk memakai email resmi @student.itera.ac.id",
  },
  {
    step: "02",
    title: "Pencocokan DPT otomatis",
    detail: "NIM 9 digit dicocokkan langsung ke Daftar Pemilih Tetap",
  },
  {
    step: "03",
    title: "Surat suara terpisah",
    detail: "Pilihan disimpan anonim tanpa tautan ke identitas pemilih",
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
      {/* Panel kiri: identitas KMK ITERA & lembar jaminan surat suara */}
      <section className="flex flex-col justify-between bg-brand px-6 py-8 text-surface sm:px-10 sm:py-10 lg:px-14 lg:py-12">
        <div className="mx-auto flex w-full max-w-md flex-col gap-8 lg:mx-0 lg:max-w-lg">
          <Logo inverted />

          <div className="flex flex-col gap-4 pt-2 lg:pt-8">
            <p className="text-xs font-medium text-surface/80">
              Keluarga Mahasiswa Katolik St. Thomas Aquinas ITERA
            </p>
            <h1 className="font-serif text-4xl font-medium leading-[1.08] tracking-[-0.02em] sm:text-[44px]">
              Suara bersama,
              <br />
              langkah bermakna
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-surface/85 sm:text-[15px]">
              Bilik suara digital Pemira KMK ITERA. Satu mahasiswa, satu suara, tercatat aman tanpa membuka pilihanmu.
            </p>
          </div>

          {/* Momen visual: kartu ringkasan surat suara kertas */}
          <div className="hidden rounded-card border border-surface/15 bg-brand-deep/55 p-5 lg:block">
            <div className="flex items-center justify-between border-b border-surface/15 pb-3">
              <span className="text-xs font-medium text-surface/85">Alur bilik suara</span>
              <span className="inline-flex items-center gap-1.5 rounded-tag bg-surface/15 px-2 py-0.5 text-xs font-medium text-surface">
                <LockKeyhole className="size-3.5" strokeWidth={1.5} aria-hidden />
                Anonim
              </span>
            </div>
            <ol className="mt-4 flex flex-col gap-3.5">
              {BALLOT_GUARANTEES.map((item) => (
                <li key={item.step} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-tag bg-surface/12 text-xs font-medium tabular-nums text-surface">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-surface">{item.title}</p>
                    <p className="text-xs leading-relaxed text-surface/75">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <p className="mt-8 hidden text-xs text-surface/65 lg:block">
          © 2026 · IMTEK KMK St. Thomas Aquinas ITERA
        </p>
      </section>

      {/* Panel kanan: kartu masuk Google ITERA */}
      <main className="sora-enter flex flex-1 flex-col justify-between px-5 py-8 sm:px-8 lg:justify-center lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <div className="paper-card rounded-card border border-line border-t-2 border-t-brand/75 bg-surface p-6 sm:p-8">
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-brand">Bilik suara digital</p>
              <h2 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.015em] text-ink">
                Masuk ke bilik suara
              </h2>
              <p className="text-sm leading-relaxed text-ink-2">
                Gunakan akun Google institusi mahasiswa ITERA yang terdaftar di DPT.
              </p>
            </div>

            {error && (
              <div className="mt-5">
                <Banner tone="error">{error}</Banner>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-3">
              <Button variant="primary" onClick={login} loading={loading} className="min-h-12 w-full">
                {!loading && <LogIn className="size-4" strokeWidth={1.5} aria-hidden />}
                Masuk dengan Google ITERA
              </Button>
              {attemptedEmail && errorParam === "invalid_email" ? (
                <p className="text-xs text-danger wrap-anywhere">
                  Akun yang dicoba: {attemptedEmail}
                </p>
              ) : (
                <p className="text-xs text-ink-3">
                  Khusus domain email @student.itera.ac.id
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-2.5 border-t border-line pt-5">
              <div className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ink-3" strokeWidth={1.5} aria-hidden />
                <span>Pilihanmu disimpan terpisah dari data pemilih dan tidak dapat dilihat panitia.</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-2">
                <Check className="mt-0.5 size-4 shrink-0 text-ink-3" strokeWidth={1.5} aria-hidden />
                <span>Suara hanya dapat dikirim satu kali pada setiap periode pemilihan.</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 lg:hidden">
          <Footer />
        </div>
      </main>
    </div>
  );
}
