"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getElection, getParticipant, getSession, signOut } from "./api";
import type { Election, Participant, Session } from "./types";

type VoterState = {
  session: Session;
  election: Election;
  participant: Participant | null;
};

type Result = { data: VoterState } | { redirect: true } | { error: true };

async function fetchVoter(): Promise<Result> {
  try {
    const session = await getSession();
    if (!session) return { redirect: true };
    const [election, participant] = await Promise.all([getElection(), getParticipant()]);
    return { data: { session, election, participant } };
  } catch {
    return { error: true };
  }
}

/** Memuat sesi, periode, dan partisipan; mengarahkan ke /masuk bila belum login. */
export function useVoter() {
  const router = useRouter();
  const [data, setData] = useState<VoterState | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchVoter().then((result) => {
      if (!active) return;
      if ("redirect" in result) router.replace("/masuk");
      else if ("error" in result) setError(true);
      else {
        setError(false);
        setData(result.data);
      }
    });
    return () => {
      active = false;
    };
  }, [router, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const logout = useCallback(async () => {
    await signOut();
    router.replace("/masuk");
  }, [router]);

  return { data, error, reload, logout };
}
