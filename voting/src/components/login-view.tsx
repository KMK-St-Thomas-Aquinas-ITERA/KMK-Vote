"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Mail, X } from "lucide-react";
import { Banner, Button, Mascot } from "@/components/ui";
import { Footer, Logo } from "@/components/app-shell";
import { signInWithGoogle } from "@/lib/voting/api";
import { INVALID_EMAIL_MESSAGE } from "@/lib/voting/identity";

// Parameter URL bisa diisi siapa saja; tampilkan hanya bila memang berbentuk alamat email.
const EMAIL_SHAPE = /^[^\s@<>]{1,64}@[a-z0-9.-]{1,100}$/i;

const VOTING_STEPS = [
  {
    step: "01",
    title: "Masuk dengan email ITERA",
    detail: "Gunakan akun Google @student.itera.ac.id milikmu.",
  },
  {
    step: "02",
    title: "Pilih kandidat",
    detail: "Lihat visi dan misi kandidat, lalu pilih calon yang ingin dipilih.",
  },
  {
    step: "03",
    title: "Konfirmasi suara anda",
    detail: "Periksa kembali pilihanmu lalu kirim. Suaramu rahasia dan hanya bisa dikirim satu kali.",
  },
] as const;

function GoogleMark() {
  return (
    <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function LoginView({
  fallbackError,
  onPreviewLogin,
  onPreviewAbout,
}: {
  fallbackError?: "invalid_email" | null;
  /** Hanya dipakai di /sora/preview agar klik tombol tidak memicu Google OAuth */
  onPreviewLogin?: () => void;
  onPreviewAbout?: () => void;
}) {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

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

  useEffect(() => {
    if (!guideOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setGuideOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [guideOpen]);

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
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      {/* Header super minimalis gaya Opelia */}
      <header className="mx-auto flex h-16 w-full max-w-lg items-center justify-between gap-4 px-5 sm:px-6">
        <Logo showSubtext />
        <a
          href="https://kmk.ukm.itera.ac.id/"
          className="inline-flex h-9 items-center gap-1 rounded-tag px-2.5 text-xs font-medium text-ink-2 transition-colors hover:bg-surface-warm hover:text-ink"
        >
          <span>Web KMK</span>
          <ArrowUpRight className="size-3.5" strokeWidth={1.75} aria-hidden />
        </a>
      </header>

      {/* Konten terpusat, lega, 1 layar utuh tanpa distraksi */}
      <main className="sora-enter mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-8 pb-24 sm:px-6 sm:py-12">
        <div className="flex flex-col items-center text-center">
          <Mascot kind="welcome" size={168} />

          <h1 className="mt-4 text-balance text-[26px] font-semibold leading-snug tracking-[-0.02em] text-ink sm:text-[30px]">
            Gunakan hak pilihmu hari ini
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-2">
            Pemilihan Raya KMK St. Thomas Aquinas ITERA. Masuk dengan email mahasiswa ITERA untuk mulai memilih.{" "}
            {onPreviewAbout ? (
              <button
                type="button"
                onClick={onPreviewAbout}
                className="inline cursor-pointer font-medium text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:text-coral-ink hover:decoration-coral-ink"
              >
                Apa itu Sora KMK?
              </button>
            ) : (
              <Link
                href="/tentang"
                className="inline font-medium text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:text-coral-ink hover:decoration-coral-ink"
              >
                Apa itu Sora KMK?
              </Link>
            )}
          </p>
        </div>

        {error && (
          <div className="mt-6">
            <Banner tone="error">{error}</Banner>
          </div>
        )}

        <div className="mt-7 flex flex-col gap-2.5">
          <Button variant="primary" onClick={login} loading={loading} className="min-h-[52px] w-full">
            {!loading && <GoogleMark />}
            <span>Lanjut dengan Google ITERA</span>
          </Button>
          {attemptedEmail && errorParam === "invalid_email" ? (
            <p className="text-center text-xs font-medium text-danger wrap-anywhere">
              Email yang dicoba: {attemptedEmail}
            </p>
          ) : (
            <p className="text-center font-mono text-[11px] text-ink-3">
              Khusus akun @student.itera.ac.id
            </p>
          )}
        </div>

        <p className="mt-8 flex flex-wrap items-center justify-center gap-1.5 text-center text-xs text-ink-2">
          <Mail className="size-3.5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden />
          <span>Mengalami kendala saat masuk? Hubungi</span>
          <a
            href="mailto:kmkvoting@gmail.com"
            className="font-semibold text-coral-ink underline-offset-2 hover:underline"
          >
            kmkvoting@gmail.com
          </a>
        </p>
      </main>

      <div className="pb-16 sm:pb-0">
        <Footer />
      </div>

      {/* Backdrop klik luar saat pop-up alur voting terbuka */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-20 bg-ink/15 backdrop-blur-[1px]"
          aria-hidden="true"
          onClick={() => setGuideOpen(false)}
        />
      )}

      {/* Tombol mengambang di pojok kanan bawah + pop-up alur voting ke atas */}
      <div className="fixed right-4 bottom-4 z-30 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
        {guideOpen && (
          <section
            id="alur-voting-popup"
            role="dialog"
            aria-labelledby="alur-voting-judul"
            className="sora-pop-up dialog-card w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-2xl border-2 border-ink bg-surface text-ink"
          >
            {/* Header pop-up hangat */}
            <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-warm px-5 py-4">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- logo merpati Sora */}
                <img
                  src="/sora/sora-icon.png"
                  alt=""
                  width={28}
                  height={28}
                  className="size-7 shrink-0 object-contain"
                  aria-hidden
                />
                <div>
                  <p className="font-mono text-[10px] font-medium tracking-[0.08em] text-ink-3 uppercase">
                    Panduan singkat
                  </p>
                  <h2 id="alur-voting-judul" className="text-[15px] font-semibold leading-tight text-ink">
                    Alur pemungutan suara
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Tutup alur pemungutan suara"
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-tag text-ink-2 transition-colors hover:bg-surface hover:text-ink"
              >
                <X className="size-4" strokeWidth={1.75} aria-hidden />
              </button>
            </div>

            {/* Timeline vertikal bersih gaya Opelia */}
            <ol className="px-5 py-5">
              {VOTING_STEPS.map((item, idx) => {
                const isLast = idx === VOTING_STEPS.length - 1;
                const badgeClass =
                  idx === 0
                    ? "border-ink bg-ink text-canvas"
                    : idx === 1
                      ? "border-ink bg-header text-ink"
                      : "border-ink bg-coral text-white";
                return (
                  <li key={item.step} className="relative flex gap-3.5 pb-5 last:pb-0">
                    {!isLast && (
                      <span
                        className="absolute top-9 bottom-1 left-[15px] w-0.5 rounded-full bg-line"
                        aria-hidden
                      />
                    )}
                    <span
                      className={`relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 font-mono text-xs font-semibold tabular-nums ${badgeClass}`}
                    >
                      {item.step}
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-semibold leading-snug text-ink">{item.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-2">{item.detail}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        <button
          type="button"
          onClick={() => setGuideOpen((prev) => !prev)}
          aria-expanded={guideOpen}
          aria-controls="alur-voting-popup"
          className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border-2 border-ink border-b-[4px] border-b-ink bg-surface py-2 pr-4 pl-2.5 text-left transition-[background-color,transform] duration-150 hover:bg-surface-warm active:translate-y-[1px] active:border-b-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-ink"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- maskot bertanya Sora */}
          <img
            src="/sora/mascot-denied.svg"
            alt=""
            width={36}
            height={36}
            className="size-9 shrink-0 object-contain"
            aria-hidden
          />
          <span className="flex flex-col leading-tight">
            <span className="text-xs font-semibold text-ink">Bingung cara milih?</span>
            <span className="text-[11px] text-ink-3">
              {guideOpen ? "Tutup panduan" : "Klik buat lihat alurnya"}
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
