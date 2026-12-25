"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircleAlert, LogIn } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { routes } from "@/lib/routes";
import { Banner, Button } from "@/components/ui";

export function AdminLoginButton() {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const errorParam = searchParams.get("error");
  const queryError =
    errorParam === "oauth_failed"
      ? "Autentikasi Google gagal atau dibatalkan. Silakan coba lagi."
      : null;
  const error = actionError ?? queryError;

  async function handleGoogleLogin() {
    setLoading(true);
    setActionError(null);
    const supabase = createClient();
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}${routes.authCallback}`,
        queryParams: {
          prompt: "select_account",
        },
      },
    });
    if (oauthError) {
      setActionError(
        oauthError.message || "Gagal menghubungkan ke layanan login Google.",
      );
      setLoading(false);
    }
  }

  return (
    <>
      {error && (
        <div style={{ marginTop: 20 }}>
          <Banner tone="error" icon={<CircleAlert size={16} />}>
            {error}
          </Banner>
        </div>
      )}

      <Button
        className="google-button"
        type="button"
        disabled={loading}
        onClick={handleGoogleLogin}
      >
        <LogIn size={18} aria-hidden="true" />
        <span>{loading ? "Mengarahkan ke Google..." : "Masuk dengan Google"}</span>
      </Button>
    </>
  );
}
