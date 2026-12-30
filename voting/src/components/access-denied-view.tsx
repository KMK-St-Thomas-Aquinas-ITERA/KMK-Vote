"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, LogIn, LogOut, Mail, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Banner, Button, Card, Mascot, PageIntro } from "@/components/ui";
import { signInWithGoogle } from "@/lib/voting/api";

export type AccessDeniedReason = "invalid_email" | "oauth_failed" | "not_in_dpt";

export function AccessDeniedView({
  reason,
  email,
  nim,
  reloading = false,
  onReload,
  onSignOut,
  onPreviewRetry,
  onPreviewBack,
}: {
  reason: AccessDeniedReason;
  email?: string | null;
  nim?: string | null;
  dptMessage?: string | null;
  reloading?: boolean;
  onReload?: () => void;
  onSignOut?: () => void;
  /** Hanya dipakai di /sora/preview agar tidak memicu OAuth sungguhan */
  onPreviewRetry?: () => void;
  onPreviewBack?: () => void;
}) {
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  async function retryGoogleLogin() {
    if (onPreviewRetry) {
      onPreviewRetry();
      return;
    }
    setSigningIn(true);
    setLoginError(null);
    const result = await signInWithGoogle();
    if (!result.ok) {
      setLoginError(result.message);
      setSigningIn(false);
    }
  }

  const isNotInDpt = reason === "not_in_dpt";
  const isOauthFailed = reason === "oauth_failed";

  const eyebrow = isNotInDpt
    ? "BELUM TERDAFTAR DI DPT"
    : isOauthFailed
      ? "AUTENTIKASI BELUM SELESAI"
      : "EMAIL TIDAK SESUAI";

  const title = isNotInDpt
    ? "NIM kamu belum ada di daftar pemilih"
    : isOauthFailed
      ? "Gagal masuk dengan Google"
      : "Gunakan email mahasiswa ITERA";

  const description = isNotInDpt ? (
    <>
      NIM kamu belum terdaftar sebagai pemilih tetap pada periode ini. Silakan hubungi panitia via email{" "}
      <a
        href="mailto:kmkvoting@gmail.com"
        className="font-semibold text-coral-ink underline-offset-2 hover:underline"
      >
        kmkvoting@gmail.com
      </a>
      .
    </>
  ) : isOauthFailed ? (
    "Proses login dibatalkan atau koneksi terputus sebelum selesai. Coba masuk kembali."
  ) : (
    "Silakan masuk kembali menggunakan akun Google mahasiswa ITERA milikmu."
  );

  return (
    <AppShell narrow onSignOut={isNotInDpt ? onSignOut : undefined}>
      <div className="flex flex-col items-center gap-4 pt-2 text-center">
        <Mascot kind="denied" size={152} />
        <PageIntro centered eyebrow={eyebrow} title={title}>
          {description}
        </PageIntro>
      </div>

      {(email || nim || !isNotInDpt) && (
        <Card className="p-0">
          <dl className="divide-y divide-line px-5">
            {email && (
              <div className="py-3.5">
                <dt className="font-mono text-[11px] text-ink-3">Email yang dicoba</dt>
                <dd className="mt-0.5 text-sm font-semibold text-ink wrap-anywhere">{email}</dd>
              </div>
            )}
            {nim && (
              <div className="py-3.5">
                <dt className="font-mono text-[11px] text-ink-3">NIM terdeteksi</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-ink tabular-nums">{nim}</dd>
              </div>
            )}
            {!isNotInDpt && (
              <div className="py-3.5">
                <dt className="font-mono text-[11px] text-ink-3">Format email yang diizinkan</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-ink wrap-anywhere">
                  nama.123456789@student.itera.ac.id
                </dd>
              </div>
            )}
          </dl>
        </Card>
      )}

      {loginError && <Banner tone="error">{loginError}</Banner>}

      <div className="flex flex-col gap-2.5">
        {isNotInDpt ? (
          <>
            <Button onClick={onReload ?? retryGoogleLogin} loading={reloading || signingIn} className="w-full">
              {!(reloading || signingIn) && <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden />}
              Muat ulang status
            </Button>
            <Button variant="secondary" onClick={onSignOut ?? onPreviewBack} className="w-full">
              <LogOut className="size-4" strokeWidth={1.75} aria-hidden />
              Keluar & ganti akun
            </Button>
          </>
        ) : (
          <>
            <Button onClick={retryGoogleLogin} loading={signingIn} className="w-full">
              {!signingIn && <LogIn className="size-4" strokeWidth={1.75} aria-hidden />}
              {isOauthFailed ? "Coba masuk lagi" : "Masuk dengan akun lain"}
            </Button>
            {onPreviewBack ? (
              <Button variant="secondary" onClick={onPreviewBack} className="w-full">
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                Kembali ke halaman masuk
              </Button>
            ) : (
              <Link
                href="/"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border-2 border-ink border-b-[4px] border-b-ink bg-surface px-5 text-sm font-semibold text-ink transition-[background-color,transform] duration-150 hover:bg-surface-warm active:translate-y-[1px] active:border-b-[3px]"
              >
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                <span>Kembali ke halaman masuk</span>
              </Link>
            )}
          </>
        )}
      </div>

      {!isNotInDpt && (
        <p className="flex flex-wrap items-center justify-center gap-1.5 text-center text-xs text-ink-2">
          <Mail className="size-3.5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden />
          <span>Mengalami kendala saat masuk? Hubungi</span>
          <a
            href="mailto:kmkvoting@gmail.com"
            className="font-semibold text-coral-ink underline-offset-2 hover:underline"
          >
            kmkvoting@gmail.com
          </a>
        </p>
      )}
    </AppShell>
  );
}
