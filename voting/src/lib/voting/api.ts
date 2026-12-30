// API layer aplikasi Voting terhubung ke Supabase Auth, PostgREST, Storage, dan RPC.
// Mengikuti kontrak database di supabase/migrations/* dan docs/DATABASE.md.

import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";
import { extractNim, fallbackDisplayName, INVALID_EMAIL_MESSAGE, normalizeEmail } from "./identity";
import type {
  Candidate,
  DptSource,
  Election,
  ElectionStatus,
  Participant,
  Position,
  Selections,
  Session,
  VoterContext,
  VoterStatus,
} from "./types";

const CANDIDATE_PHOTOS_BUCKET = "candidate-photos";
const NETWORK_MESSAGE = "Koneksi terputus. Periksa internetmu lalu coba lagi.";

export type VotingErrorCode =
  | "NETWORK"
  | "AUTH"
  | "INVALID_EMAIL"
  | "CONFLICT"
  | "NOT_ELIGIBLE"
  | "INCOMPLETE"
  | "INVALID_CHOICE"
  | "ALREADY_VOTED";

export class VotingError extends Error {
  constructor(
    public code: VotingErrorCode,
    message: string,
    public attemptedEmail?: string,
  ) {
    super(message);
    this.name = "VotingError";
  }
}

type RawElection = {
  id: string;
  name: string;
  period_key: string;
  status: ElectionStatus;
};

type RawDptVoter = {
  id: string;
  election_id: string;
  nim: string;
  full_name: string;
  faculty: string | null;
  study_program: string | null;
  gender: string | null;
  cohort_year: number | null;
  email_normalized: string | null;
  voted_at: string | null;
  source: DptSource;
  voter_status: VoterStatus;
};

type CheckOrBindDptRpcResponse =
  | { status: "NO_OPEN_ELECTION"; message: string; election: null; voter: null }
  | {
      status: "NOT_IN_DPT";
      message: string;
      nim: string;
      email_normalized: string;
      election: RawElection;
      voter: null;
    }
  | { status: "OK"; election: RawElection; voter: RawDptVoter };

type VoterStatusRpcResponse = {
  election: RawElection | null;
  voter: RawDptVoter | null;
  in_dpt: boolean;
  is_valid_itera_email: boolean;
};

type CastVoteRpcResponse = {
  status: "OK";
  election_id: string;
  voter_id: string;
  voter_status: "VOTED";
  voted_at: string;
};

type RawPositionRow = {
  id: string;
  name: string;
  display_order: number;
};

type RawCandidateRow = {
  id: string;
  position_id: string;
  candidate_number: number | null;
  name: string;
  photo_path: string | null;
  profile: string | null;
  vision: string | null;
  mission: string | null;
  work_program: string | null;
};

export function mapRpcError(error: unknown): VotingError {
  if (error instanceof VotingError) return error;

  const errObj = (error ?? {}) as { code?: string; message?: string };
  const code = errObj.code ?? "";
  const message = errObj.message ?? "";

  if (message.includes("Gunakan akun Google mahasiswa ITERA")) {
    return new VotingError("INVALID_EMAIL", INVALID_EMAIL_MESSAGE);
  }
  if (message.includes("Konflik identitas") || code === "23505") {
    return new VotingError(
      "CONFLICT",
      message || "Terjadi konflik identitas akun pada periode ini. Hubungi panitia.",
    );
  }
  if (message.includes("sudah menggunakan hak pilih")) {
    return new VotingError("ALREADY_VOTED", "Kamu sudah menggunakan hak pilih pada periode ini.");
  }
  if (
    message.includes("tidak lengkap") ||
    message.includes("lebih dari satu kali") ||
    message.includes("Format pilihan tidak sah")
  ) {
    return new VotingError(
      "INCOMPLETE",
      message || "Pilih tepat satu kandidat untuk setiap jabatan aktif.",
    );
  }
  if (message.includes("tidak sah")) {
    return new VotingError(
      "INVALID_CHOICE",
      message || "Terdapat pilihan kandidat atau jabatan yang tidak valid.",
    );
  }
  if (message.includes("Pemungutan suara ditolak")) {
    return new VotingError("NOT_ELIGIBLE", "Pemungutan suara sudah ditutup. Suaramu tidak terkirim.");
  }
  if (
    message.includes("tidak terdaftar") ||
    message.includes("belum terdaftar") ||
    message.includes("DPT") ||
    message.includes("berstatus") ||
    message.includes("Tidak ada jabatan") ||
    code === "P0002"
  ) {
    return new VotingError(
      "NOT_ELIGIBLE",
      message || "Kamu belum dapat mengirim suara pada periode ini.",
    );
  }
  if (code === "42501") {
    return new VotingError("AUTH", "Sesi kamu tidak valid. Silakan masuk kembali.");
  }

  return new VotingError("NETWORK", NETWORK_MESSAGE);
}

/** Server auth tidak terjangkau (offline, timeout, 5xx, 429) bukan berarti sesi berakhir. */
function isConnectionError(error: AuthError): boolean {
  return isAuthRetryableFetchError(error) || error.status === 429 || (error.status ?? 0) >= 500;
}

export function parseMissionLines(mission: string | null): string[] {
  if (!mission) return [];
  return mission
    .split(/\\n|\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function mapElection(raw: RawElection): Election {
  return {
    id: raw.id,
    name: raw.name,
    periodKey: raw.period_key,
    status: raw.status,
  };
}

function mapDptVoter(raw: RawDptVoter, fallbackEmail: string): Participant {
  const email = normalizeEmail(raw.email_normalized ?? fallbackEmail);
  return {
    id: raw.id,
    electionId: raw.election_id,
    fullName: raw.full_name?.trim() || fallbackDisplayName(email),
    email,
    nim: raw.nim,
    faculty: raw.faculty?.trim() || null,
    studyProgram: raw.study_program?.trim() || null,
    gender: raw.gender?.trim() || null,
    cohortYear: raw.cohort_year ?? null,
    source: raw.source,
    status: raw.voter_status,
    votedAt: raw.voted_at,
  };
}

function resolveDisplayName(metadata: Record<string, unknown> | undefined, email: string): string {
  const fullName = typeof metadata?.full_name === "string" ? metadata.full_name.trim() : "";
  const name = typeof metadata?.name === "string" ? metadata.name.trim() : "";
  return fullName || name || fallbackDisplayName(email);
}

export async function getSession(): Promise<Session | null> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user || !data.user.email) return null;

  const email = normalizeEmail(data.user.email);
  return {
    id: data.user.id,
    email,
    name: resolveDisplayName(data.user.user_metadata, email),
  };
}

export async function signInWithGoogle(): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = createClient();
  // Jangan kirim klaim Google Workspace `hd` sesuai keputusan PRD 5.2;
  // validasi akhiran email & NIM dilakukan server-side di /auth/callback dan RPC.
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/sora/auth/callback/`,
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error) {
    return {
      ok: false,
      message: "Gagal memulai masuk dengan Google. Periksa koneksi lalu coba lagi.",
    };
  }
  return { ok: true };
}

export async function signOut(): Promise<void> {
  const supabase = createClient();
  // Gunakan scope "local" agar keluar dari Voting tidak mencabut sesi Admin/Validator
  // yang kebetulan memakai akun Google yang sama di tab/aplikasi lain.
  await supabase.auth.signOut({ scope: "local" });
}

/**
 * Memuat sesi, periode aktif/terakhir, dan status DPT.
 * Saat periode OPEN, check_or_bind_dpt_voter mencocokkan NIM ke public.election_dpt
 * dan mengikat auth_user_id + email_normalized secara otomatis (PRD v2.0, VOT-FR-02).
 */
export async function getVoterContext(): Promise<VoterContext | null> {
  const supabase = createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError && isConnectionError(userError)) throw new VotingError("NETWORK", NETWORK_MESSAGE);
  if (userError || !userData.user) return null;

  const email = normalizeEmail(userData.user.email ?? "");
  if (!extractNim(email)) {
    await supabase.auth.signOut({ scope: "local" });
    throw new VotingError("INVALID_EMAIL", INVALID_EMAIL_MESSAGE, email || undefined);
  }

  const displayName = resolveDisplayName(userData.user.user_metadata, email);
  const session: Session = {
    id: userData.user.id,
    email,
    name: displayName,
  };

  const { data: dptRaw, error: dptError } = await supabase.rpc("check_or_bind_dpt_voter", {
    p_display_name: displayName,
  });

  if (dptError) {
    const mapped = mapRpcError(dptError);
    if (mapped.code === "INVALID_EMAIL") {
      mapped.attemptedEmail = email || undefined;
      await supabase.auth.signOut({ scope: "local" });
    }
    throw mapped;
  }

  const res = dptRaw as CheckOrBindDptRpcResponse;
  if (res.status === "OK") {
    return {
      session,
      election: mapElection(res.election),
      participant: mapDptVoter(res.voter, email),
      inDpt: true,
    };
  }

  if (res.status === "NOT_IN_DPT") {
    return {
      session,
      election: mapElection(res.election),
      participant: null,
      inDpt: false,
      notInDptNim: res.nim,
      notInDptMessage: res.message,
    };
  }

  // Tidak ada periode OPEN: cek read-only apakah ada periode CLOSED/LOCKED terakhir
  const statusResult = await getVoterStatus();
  return {
    session,
    election: statusResult.election,
    participant: statusResult.participant,
    inDpt: statusResult.inDpt,
  };
}

/** Pemeriksaan status read-only (dipakai setelah timeout agar tidak bermutasi). */
export async function getVoterStatus(
  electionId?: string,
): Promise<{ election: Election | null; participant: Participant | null; inDpt: boolean }> {
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const fallbackEmail = normalizeEmail(userData.user?.email ?? "");
  const args = electionId ? { p_election_id: electionId } : {};
  const { data, error } = await supabase.rpc("get_my_voter_status", args);
  if (error) throw mapRpcError(error);

  const res = data as VoterStatusRpcResponse;
  return {
    election: res.election ? mapElection(res.election) : null,
    participant: res.voter ? mapDptVoter(res.voter, fallbackEmail) : null,
    inDpt: Boolean(res.in_dpt),
  };
}

/** Mengambil posisi & kandidat aktif dari database untuk periode yang ditentukan. */
export async function getBallot(electionId: string): Promise<Position[]> {
  const supabase = createClient();

  const [posRes, candRes] = await Promise.all([
    supabase
      .from("election_positions")
      .select("id, name, display_order")
      .eq("election_id", electionId)
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    supabase
      .from("candidates")
      .select("id, position_id, candidate_number, name, photo_path, profile, vision, mission, work_program")
      .eq("election_id", electionId)
      .eq("is_active", true)
      .order("candidate_number", { ascending: true, nullsFirst: false })
      .order("name", { ascending: true }),
  ]);

  if (posRes.error) throw mapRpcError(posRes.error);
  if (candRes.error) throw mapRpcError(candRes.error);

  const positionsRaw = (posRes.data ?? []) as RawPositionRow[];
  const candidatesRaw = (candRes.data ?? []) as RawCandidateRow[];

  const byPosition = new Map<string, Candidate[]>();
  for (const row of candidatesRaw) {
    const photoUrl = row.photo_path?.trim()
      ? supabase.storage.from(CANDIDATE_PHOTOS_BUCKET).getPublicUrl(row.photo_path.trim()).data.publicUrl
      : null;

    const candidate: Candidate = {
      id: row.id,
      number: row.candidate_number,
      name: row.name,
      profile: row.profile?.trim() || null,
      photoUrl,
      vision: row.vision?.trim() || null,
      missions: parseMissionLines(row.mission),
      workProgram: row.work_program?.trim() || null,
    };

    const list = byPosition.get(row.position_id) ?? [];
    list.push(candidate);
    byPosition.set(row.position_id, list);
  }

  return positionsRaw.map((pos) => ({
    id: pos.id,
    name: pos.name,
    order: pos.display_order,
    candidates: byPosition.get(pos.id) ?? [],
  }));
}

/** Mengirim suara atomik melalui RPC database `public.cast_vote` (VOT-FR-07/08). */
export async function submitBallot(
  electionId: string,
  selections: Selections,
): Promise<{ votedAt: string }> {
  const supabase = createClient();
  const payload = Object.entries(selections).map(([position_id, candidate_id]) => ({
    position_id,
    candidate_id,
  }));

  const { data, error } = await supabase.rpc("cast_vote", {
    p_election_id: electionId,
    p_selections: payload,
  });

  if (error) throw mapRpcError(error);

  const res = data as CastVoteRpcResponse;
  return { votedAt: res.voted_at };
}
