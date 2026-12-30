"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  UserX,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Banner, Button, Card, CardTitle, ElectionBadge, PageIntro } from "@/components/ui";
import { signInWithGoogle } from "@/lib/voting/api";
import { formatToday } from "@/lib/voting/format";

export type AccessDeniedReason = "invalid_email" | "oauth_failed" | "not_in_dpt";

export function AccessDeniedView({
  reason,
  email,
  nim,
  dptMessage,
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

  const title = isNotInDpt
    ? "NIM belum terdaftar"
    : isOauthFailed
      ? "Gagal masuk dengan Google"
      : "Akses ditolak";

  const subtitle = isNotInDpt
    ? "Akun ITERA kamu belum ditemukan pada daftar pemilih periode ini."
    : isOauthFailed
      ? "Proses autentikasi Google belum selesai atau dibatalkan."
      : "Akun Google yang kamu pakai bukan email mahasiswa ITERA.";

  const cardTitle = isNotInDpt
    ? "Belum masuk daftar pemilih (DPT)"
    : isOauthFailed
      ? "Proses masuk tidak selesai"
      : "Gunakan email @student.itera.ac.id";

  const badgeLabel = isNotInDpt
    ? "Belum di DPT"
    : isOauthFailed
      ? "Gagal masuk"
      : "Email tidak sesuai";

  const Icon = isNotInDpt ? UserX : isOauthFailed ? AlertCircle : ShieldAlert;

  return (
    <AppShell status={isNotInDpt ? "OPEN" : undefined} onSignOut={isNotInDpt ? onSignOut : undefined}>
      <PageIntro eyebrow={formatToday()} title={title}>
        {subtitle}
      </PageIntro>

      <Card accent className="flex flex-col gap-5">
        <div className="flex items-start gap-3.5">
          <span
            className="grid size-11 shrink-0 place-items-center rounded-full bg-danger-bg text-danger"
            aria-hidden
          >
            <Icon className="size-5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <CardTitle
              aside={
                isNotInDpt ? (
                  <ElectionBadge status="OPEN" />
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-tag bg-danger-bg px-2.5 py-1 text-xs font-bold text-danger">
                    <span className="size-1.5 rounded-full bg-current" aria-hidden />
                    {badgeLabel}
                  </span>
                )
              }
            >
              {cardTitle}
            </CardTitle>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
              {isNotInDpt
                ? dptMessage ||
                  "NIM kamu belum tercatat pada Daftar Pemilih Tetap (DPT) periode ini. Jika kamu mahasiswa Katolik ITERA / anggota KMK, ikuti 2 langkah berikut:"
                : isOauthFailed
                  ? "Koneksi terputus atau jendela login Google ditutup sebelum verifikasi selesai. Silakan coba masuk lagi menggunakan akun Google mahasiswa ITERA."
                  : "Silakan masuk kembali menggunakan akun Google mahasiswa ITERA milikmu."}
            </p>
          </div>
        </div>

        {isNotInDpt && (
          <ol className="flex flex-col gap-2 rounded-control border border-line bg-canvas/85 px-4 py-3 text-xs leading-relaxed text-ink-2">
            <li>
              <span className="font-bold text-ink">1. Hubungi panitia / Validator KMK</span> dan tunjukkan KTM atau bukti keanggotaan untuk didaftarkan.
            </li>
            <li>
              <span className="font-bold text-ink">2. Klik tombol Muat ulang status</span> di bawah ini setelah panitia selesai menambahkan NIM kamu.
            </li>
          </ol>
        )}

        {(email || nim) && (
          <dl className="divide-y divide-line rounded-control border border-line bg-canvas/60 px-4">
            {email && (
              <div className="py-3">
                <dt className="text-xs text-ink-3">Email yang dicoba</dt>
                <dd className="mt-0.5 text-sm font-bold text-ink wrap-anywhere">{email}</dd>
              </div>
            )}
            {nim && (
              <div className="py-3">
                <dt className="text-xs text-ink-3">NIM terdeteksi</dt>
                <dd className="mt-0.5 text-sm font-bold text-ink tabular-nums">{nim}</dd>
              </div>
            )}
            {!isNotInDpt && (
              <div className="py-3">
                <dt className="text-xs text-ink-3">Format email yang diizinkan</dt>
                <dd className="mt-0.5 text-sm font-bold text-ink wrap-anywhere">
                  nama.123456789@student.itera.ac.id
                </dd>
              </div>
            )}
          </dl>
        )}

        {loginError && <Banner tone="error">{loginError}</Banner>}

        {isNotInDpt ? (
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button onClick={onReload ?? retryGoogleLogin} loading={reloading || signingIn} className="sm:flex-1">
              {!(reloading || signingIn) && <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden />}
              Muat ulang status
            </Button>
            <Button variant="secondary" onClick={onSignOut ?? onPreviewBack} className="sm:w-auto">
              <LogOut className="size-4" strokeWidth={1.75} aria-hidden />
              Keluar & ganti akun
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button onClick={retryGoogleLogin} loading={signingIn} className="sm:flex-1">
              {!signingIn && <LogIn className="size-4" strokeWidth={1.75} aria-hidden />}
              {isOauthFailed ? "Coba masuk lagi" : "Masuk dengan akun lain"}
            </Button>
            {onPreviewBack ? (
              <Button variant="secondary" onClick={onPreviewBack} className="sm:w-auto">
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                Kembali ke halaman masuk
              </Button>
            ) : (
              <Link
                href="/"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-5 text-sm font-bold text-ink transition-colors hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-ink"
              >
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                <span>Kembali ke halaman masuk</span>
              </Link>
            )}
          </div>
        )}

        <div className="border-t border-line pt-4 text-center text-xs text-ink-2">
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
      </Card>
    </AppShell>
  );
}
