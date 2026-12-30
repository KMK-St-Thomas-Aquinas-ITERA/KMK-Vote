"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { getVoterContext, signOut, VotingError } from "./api";
import type { VoterContext } from "./types";

type Result =
  | { data: VoterContext }
  | { unauthenticated: true; authError?: "invalid_email"; attemptedEmail?: string }
  | { error: string };

async function consumeOAuthCodeIfPresent(): Promise<void> {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const code = url.searchParams.get("code");
  if (!code) return;

  const supabase = createClient();
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      await supabase.auth.exchangeCodeForSession(code).catch(() => { });
    }
  } finally {
    url.searchParams.delete("code");
    url.searchParams.delete("state");
    const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState({}, "", cleanUrl);
  }
}

async function fetchVoter(): Promise<Result> {
  try {
    await consumeOAuthCodeIfPresent();
    const context = await getVoterContext();
    if (!context) return { unauthenticated: true };
    return { data: context };
  } catch (e) {
    if (e instanceof VotingError) {
      if (e.code === "INVALID_EMAIL") {
        return { unauthenticated: true, authError: "invalid_email", attemptedEmail: e.attemptedEmail };
      }
      if (e.code === "AUTH") {
        return { unauthenticated: true };
      }
      return { error: e.message };
    }
    return { error: "Gagal memuat data. Periksa koneksimu lalu coba lagi." };
  }
}

/**
 * Memuat sesi, periode, dan partisipan dari Supabase.
 * Secara default mengarahkan ke `/` bila belum login; pada halaman `/` sendiri,
 * set `redirectWhenSignedOut: false` agar halaman login langsung tampil di `/sora/`.
 */
export function useVoter(options?: { redirectWhenSignedOut?: boolean }) {
  const redirectWhenSignedOut = options?.redirectWhenSignedOut ?? true;
  const router = useRouter();
  const [data, setData] = useState<VoterContext | null>(null);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [authError, setAuthError] = useState<"invalid_email" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchVoter().then((result) => {
      if (!active) return;
      setReloading(false);
      if ("unauthenticated" in result) {
        if (result.authError === "invalid_email") {
          const params = new URLSearchParams({ reason: "invalid_email" });
          if (result.attemptedEmail) params.set("email", result.attemptedEmail);
          router.replace(`/akses-ditolak?${params.toString()}`);
          return;
        }
        if (redirectWhenSignedOut) {
          router.replace("/");
        } else {
          setData(null);
          setError(null);
          setAuthError(null);
          setUnauthenticated(true);
        }
      } else if ("error" in result) {
        setError(result.error);
      } else {
        setError(null);
        setAuthError(null);
        setUnauthenticated(false);
        setData(result.data);
      }
    });
    return () => {
      active = false;
    };
  }, [router, attempt, redirectWhenSignedOut]);

  const reload = useCallback(() => {
    setReloading(true);
    setAttempt((n) => n + 1);
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    // Muat ulang penuh agar data pemilih tidak tersisa di halaman yang disimpan Next.
    window.location.replace("/sora/");
  }, []);

  return { data, unauthenticated, authError, error, reloading, reload, logout };
}
