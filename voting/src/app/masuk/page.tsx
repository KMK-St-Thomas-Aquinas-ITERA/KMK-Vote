"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn, ShieldCheck, Sprout } from "lucide-react";
import { Banner, Button } from "@/components/ui";
import { Footer } from "@/components/app-shell";
import { DemoPanel } from "@/components/demo-panel";
import { getSession, readDemoState, signInWithGoogle } from "@/lib/voting/api";

export default function MasukPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attemptedEmail, setAttemptedEmail] = useState<string | null>(null);

  useEffect(() => {
    getSession().then((s) => s && router.replace("/"));
  }, [router]);

  async function login() {
    setLoading(true);
    setError(null);
    const result = await signInWithGoogle();
    if (result.ok) {
      router.replace("/");
      return;
    }
    setAttemptedEmail(readDemoState().loginEmail);
    setError(result.message);
    setLoading(false);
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
          {attemptedEmail && error ? (
            <p className="text-xs text-danger">Kamu mencoba masuk dengan {attemptedEmail}.</p>
          ) : (
            <p className="text-xs text-ink-2">Hanya email @student.itera.ac.id yang dapat masuk.</p>
          )}
        </div>

        <div className="flex gap-3 border-t border-line pt-5 text-xs leading-relaxed text-ink-2">
          <ShieldCheck className="size-[18px] shrink-0 text-ink-2" aria-hidden />
          Pilihanmu rahasia dan terpisah dari identitasmu.
        </div>
      </main>
      <Footer />
      <DemoPanel />
    </div>
  );
}
