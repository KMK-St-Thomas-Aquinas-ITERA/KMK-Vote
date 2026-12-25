"use client";

import { useState } from "react";
import { createClient } from "@/utils/supabase/client";

const callbackErrors: Record<string, string> = {
  oauth_failed: "Login Google gagal. Silakan coba lagi.",
  access_check_failed:
    "Login berhasil, tetapi izin petugas gagal diperiksa. Hubungi Admin.",
  not_authorized:
    "Email Google ini belum terdaftar aktif sebagai Validator atau Admin.",
};

export function ValidatorLoginForm({ error }: { error?: string }) {
  const [errorMessage, setErrorMessage] = useState(
    error ? callbackErrors[error] ?? callbackErrors.oauth_failed : null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleGoogleSignIn() {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: { prompt: "select_account" },
        },
      });

      if (signInError) {
        setErrorMessage("Login Google gagal dimulai. Periksa koneksi dan coba lagi.");
        setIsSubmitting(false);
      }
    } catch {
      setErrorMessage("Tidak dapat menghubungi layanan login. Periksa koneksi lalu coba lagi.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      {errorMessage && (
        <p
          role="alert"
          className="border border-[#e5c9c9] bg-[#fff8f8] px-3 py-2 text-sm text-[#8a1f1f]"
        >
          {errorMessage}
        </p>
      )}

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isSubmitting}
        className="flex min-h-12 w-full items-center justify-center gap-3 border border-[#cfcfcf] bg-white px-4 text-sm font-semibold transition-colors hover:bg-[#f5f5f5] disabled:cursor-wait disabled:opacity-60"
      >
        {isSubmitting ? "Mengalihkan ke Google..." : "Masuk dengan Google"}
      </button>
    </div>
  );
}
