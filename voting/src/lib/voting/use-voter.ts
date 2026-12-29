"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getVoterContext, signOut, VotingError } from "./api";
import type { VoterContext } from "./types";

type Result =
  | { data: VoterContext }
  | { redirect: string }
  | { error: string };

async function fetchVoter(): Promise<Result> {
  try {
    const context = await getVoterContext();
    if (!context) return { redirect: "/masuk" };
    return { data: context };
  } catch (e) {
    if (e instanceof VotingError) {
      if (e.code === "INVALID_EMAIL") {
        return { redirect: "/masuk?error=invalid_email" };
      }
      if (e.code === "AUTH") {
        return { redirect: "/masuk" };
      }
      return { error: e.message };
    }
    return { error: "Gagal memuat data. Periksa koneksimu lalu coba lagi." };
  }
}

/** Memuat sesi, periode, dan partisipan dari Supabase; mengarahkan ke /masuk bila belum login. */
export function useVoter() {
  const router = useRouter();
  const [data, setData] = useState<VoterContext | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchVoter().then((result) => {
      if (!active) return;
      setReloading(false);
      if ("redirect" in result) router.replace(result.redirect);
      else if ("error" in result) setError(result.error);
      else {
        setError(null);
        setData(result.data);
      }
    });
    return () => {
      active = false;
    };
  }, [router, attempt]);

  const reload = useCallback(() => {
    setReloading(true);
    setAttempt((n) => n + 1);
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    // Muat ulang penuh agar data pemilih tidak tersisa di halaman yang disimpan Next.
    window.location.replace("/sora/masuk/");
  }, []);

  return { data, error, reloading, reload, logout };
}
