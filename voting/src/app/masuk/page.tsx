"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn, ShieldCheck, Sprout } from "lucide-react";
import { Banner, Button } from "@/components/ui";
import { Footer } from "@/components/app-shell";
import { getSession, signInWithGoogle } from "@/lib/voting/api";
import { INVALID_EMAIL_MESSAGE } from "@/lib/voting/identity";

// Parameter URL bisa diisi siapa saja; tampilkan hanya bila memang berbentuk alamat email.
const EMAIL_SHAPE = /^[^\s@<>]{1,64}@[a-z0-9.-]{1,100}$/i;

function MasukContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const errorParam = searchParams.get("error");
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
    let active = true;
    // Jika baru dialihkan karena error, biarkan user membaca pesan dan tidak auto-redirect.
    if (errorParam) return;
    getSession().then((s) => {
      if (active && s) router.replace("/");
    });
    return () => {
      active = false;
    };
  }, [router, errorParam]);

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
    <div className="flex min-h-dvh flex-col">
      <section className="bg-brand text-surface">
        <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 pb-10 pt-8">
          <div className="flex items-center gap-2">
            <Sprout className="size-6" strokeWidth={1.5} aria-hidden />
            <span className="font-serif text-2xl">SORA KMK</span>
          </div>
          <p className="mt-8 text-xs tracking-wide">KELUARGA MAHASISWA KATOLIK ITERA</p>
          <p className="font-serif text-4xl leading-tight">
            Suara bersama,
            <br />
            langkah bermakna.
          </p>
          <p className="text-sm leading-relaxed text-surface/85">Bilik suara digital KMK ITERA.</p>
        </div>
      </section>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-8">
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold tracking-wide text-brand">SELAMAT DATANG</p>
          <h1 className="font-serif text-[28px] leading-snug">Masuk ke bilik suara</h1>
          <p className="text-sm leading-relaxed text-ink-2">Gunakan akun Google mahasiswa ITERA.</p>
        </div>

        {error && <Banner tone="error">{error}</Banner>}

        <div className="flex flex-col gap-3">
          <Button variant="secondary" onClick={login} loading={loading} className="w-full">
            {!loading && <LogIn className="size-[18px] text-brand" aria-hidden />}
            Masuk dengan Google ITERA
          </Button>
          {attemptedEmail && errorParam === "invalid_email" ? (
            <p className="text-xs text-danger wrap-anywhere">Kamu mencoba masuk dengan {attemptedEmail}.</p>
          ) : (
            <p className="text-xs text-ink-2">Hanya email @student.itera.ac.id yang dapat masuk.</p>
          )}
        </div>

        <div className="flex gap-3 border-t border-line pt-5 text-xs leading-relaxed text-ink-2">
          <ShieldCheck className="size-[18px] shrink-0 text-ink-2" aria-hidden />
          Pilihanmu disimpan terpisah dari data dirimu.
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function MasukPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-canvas text-sm text-ink-2">
          Memuat…
        </div>
      }
    >
      <MasukContent />
    </Suspense>
  );
}
