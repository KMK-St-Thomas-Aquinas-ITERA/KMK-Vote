// API mock untuk frontend Voting. Bentuk fungsinya mengikuti panggilan yang
// nanti diganti ke Supabase Auth + fungsi database submit_ballot (PRD bab 7).
// State demo disimpan di localStorage agar reload/login ulang tetap konsisten.

import { extractNim, INVALID_EMAIL_MESSAGE } from "./identity";
import { mockElection, mockPositions } from "./mock-data";
import type {
  Election,
  ElectionStatus,
  Participant,
  Position,
  Selections,
  Session,
} from "./types";

const STORAGE_KEY = "sora-voting-demo";

export const DEMO_VALID_EMAIL = "mario.123140023@student.itera.ac.id";
export const DEMO_INVALID_EMAIL = "mario.sitanggang@gmail.com";

export type DemoState = {
  electionStatus: ElectionStatus;
  validated: boolean;
  validatedAt: string | null;
  votedAt: string | null;
  signedIn: boolean;
  loginEmail: string;
  failNextSubmit: boolean;
};

const defaultState: DemoState = {
  electionStatus: "OPEN",
  validated: true,
  validatedAt: "2026-11-02T09:14:00+07:00",
  votedAt: null,
  signedIn: false,
  loginEmail: DEMO_VALID_EMAIL,
  failNextSubmit: false,
};

export function readDemoState(): DemoState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultState, ...JSON.parse(raw) } : defaultState;
  } catch {
    return defaultState;
  }
}

export function writeDemoState(patch: Partial<DemoState>): DemoState {
  const next = { ...readDemoState(), ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Penyimpanan diblokir: state hanya bertahan sampai reload.
  }
  return next;
}

export function resetDemoState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));

export class VotingError extends Error {
  constructor(
    public code: "NETWORK" | "NOT_ELIGIBLE" | "INCOMPLETE" | "INVALID_CHOICE" | "ALREADY_VOTED",
    message: string,
  ) {
    super(message);
  }
}

export async function getSession(): Promise<Session | null> {
  await delay(150);
  const s = readDemoState();
  return s.signedIn ? { email: s.loginEmail, name: "Mario Sitanggang" } : null;
}

export async function signInWithGoogle(): Promise<{ ok: true } | { ok: false; message: string }> {
  await delay(600);
  const { loginEmail } = readDemoState();
  // Email di luar domain/pola ditolak sebelum record partisipan dibuat.
  if (!extractNim(loginEmail)) return { ok: false, message: INVALID_EMAIL_MESSAGE };
  writeDemoState({ signedIn: true });
  return { ok: true };
}

export async function signOut() {
  await delay(150);
  writeDemoState({ signedIn: false });
}

export async function getElection(): Promise<Election> {
  await delay();
  return { ...mockElection, status: readDemoState().electionStatus };
}

/** Partisipan hanya ada saat periode OPEN (PRD 6.3). */
export async function getParticipant(): Promise<Participant | null> {
  await delay();
  const s = readDemoState();
  const nim = extractNim(s.loginEmail);
  if (!s.signedIn || !nim || s.electionStatus !== "OPEN") return null;
  return {
    name: "Mario Sitanggang",
    email: s.loginEmail,
    nim,
    status: s.votedAt ? "VOTED" : s.validated ? "VALIDATED" : "PENDING",
    validatedAt: s.validated ? s.validatedAt : null,
    votedAt: s.votedAt,
  };
}

function assertEligible(s: DemoState) {
  if (!s.signedIn || s.electionStatus !== "OPEN" || !s.validated) {
    throw new VotingError("NOT_ELIGIBLE", "Kamu belum dapat membuka surat suara.");
  }
  if (s.votedAt) throw new VotingError("ALREADY_VOTED", "Kamu sudah memilih pada periode ini.");
}

/** Gate bilik suara (VOT-FR-05). */
export async function getBallot(): Promise<Position[]> {
  await delay();
  assertEligible(readDemoState());
  return [...mockPositions].sort((a, b) => a.order - b.order);
}

/** Pengganti fungsi database tepercaya (VOT-FR-07/08). */
export async function submitBallot(selections: Selections): Promise<{ votedAt: string }> {
  await delay(1200);
  const s = readDemoState();
  assertEligible(s);
  for (const pos of mockPositions) {
    const choice = selections[pos.id];
    if (!choice) throw new VotingError("INCOMPLETE", `${pos.name} belum dipilih.`);
    if (!pos.candidates.some((c) => c.id === choice)) {
      throw new VotingError("INVALID_CHOICE", "Pilihan tidak valid.");
    }
  }
  const votedAt = new Date().toISOString();
  writeDemoState({ votedAt });
  if (s.failNextSubmit) {
    // Simulasi timeout: suara tersimpan tetapi respons tidak sampai ke browser.
    writeDemoState({ failNextSubmit: false });
    throw new VotingError("NETWORK", "Koneksi terputus.");
  }
  return { votedAt };
}
