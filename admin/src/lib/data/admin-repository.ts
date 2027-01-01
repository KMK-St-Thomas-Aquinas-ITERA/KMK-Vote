import { createClient } from "@/utils/supabase/server";
import type {
  AuditEntry,
  Candidate,
  CohortTurnout,
  DptGender,
  DptImportRowInput,
  DptSource,
  DptVoter,
  DptVoterInput,
  DptVoterUpdateInput,
  Election,
  ElectionStatus,
  FacultyTurnout,
  ParticipationStats,
  Position,
  PositionResult,
  StaffMember,
  StaffRole,
  StudyProgramTurnout,
} from "@/lib/domain/types";

const CANDIDATE_PHOTOS_BUCKET = "candidate-photos";
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DPT_PAGE_SIZE = 1000;
const DPT_IMPORT_CHUNK_SIZE = 500;

type RawElection = {
  id: string;
  name: string;
  period_key: string;
  status: ElectionStatus;
  created_at: string;
  scheduled_open_at: string | null;
  opened_at: string | null;
  opened_by: string | null;
  closed_at: string | null;
  closed_by: string | null;
  locked_at: string | null;
  locked_by: string | null;
};

type RawPosition = {
  id: string;
  election_id: string;
  name: string;
  display_order: number;
  is_active: boolean;
};

type RawCandidate = {
  id: string;
  election_id: string;
  position_id: string;
  candidate_number: number | null;
  name: string;
  photo_path: string | null;
  profile: string | null;
  vision: string | null;
  mission: string | null;
  work_program: string | null;
  is_active: boolean;
};

type RawStaff = {
  id: string;
  email_normalized: string;
  role: StaffRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type RawDpt = {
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
  added_by: string | null;
  added_at: string;
  notes: string | null;
};

type RawAudit = {
  id: string;
  actor_auth_user_id: string | null;
  actor_role: "ADMIN" | "VALIDATOR" | "SYSTEM";
  election_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

type PgErrorLike = {
  code?: string;
  message?: string;
};

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}`;
}

function formatDateTimeLocalWib(iso: string | null | undefined): string | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return undefined;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
}

function mapPgError(error: PgErrorLike | null | undefined, fallback: string): string {
  if (!error) return fallback;
  const msg = error.message ?? "";
  if (error.code === "23505") {
    if (msg.includes("elections_name_unique")) {
      return "Nama periode sudah digunakan. Gunakan nama lain.";
    }
    if (msg.includes("elections_period_key_unique")) {
      return "Tahun akademik / kode periode sudah terdaftar pada periode lain.";
    }
    if (msg.includes("elections_single_open_idx")) {
      return "Masih ada periode lain berstatus OPEN. Tutup periode tersebut terlebih dahulu.";
    }
    if (msg.includes("election_positions_election_name_unique")) {
      return "Nama jabatan sudah digunakan pada periode ini.";
    }
    if (msg.includes("election_positions_election_order_unique")) {
      return "Urutan tampil jabatan sudah digunakan pada periode ini.";
    }
    if (msg.includes("candidates_position_number_unique")) {
      return "Nomor urut kandidat sudah digunakan pada jabatan ini.";
    }
    if (msg.includes("election_dpt_election_nim_unique")) {
      return "NIM tersebut sudah terdaftar pada DPT periode ini.";
    }
    return msg || "Data duplikat terdeteksi pada database.";
  }
  if (error.code === "42501") {
    return "Akses ditolak: tindakan ini memerlukan izin Admin/Main aktif.";
  }
  return msg || fallback;
}

function resolveCandidatePhotoUrl(
  supabase: Awaited<ReturnType<typeof createClient>>,
  photoPath: string | null,
): string | undefined {
  if (!photoPath) return undefined;
  if (/^https?:\/\//i.test(photoPath)) return photoPath;
  const { data } = supabase.storage
    .from(CANDIDATE_PHOTOS_BUCKET)
    .getPublicUrl(photoPath);
  return data.publicUrl || undefined;
}

function mapCandidate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  raw: RawCandidate,
): Candidate {
  return {
    id: raw.id,
    positionId: raw.position_id,
    name: raw.name,
    number: raw.candidate_number ?? undefined,
    profile: raw.profile ?? "",
    vision: raw.vision ?? "",
    mission: raw.mission ?? "",
    workProgram: raw.work_program ?? "",
    photoPath: raw.photo_path ?? undefined,
    photoUrl: resolveCandidatePhotoUrl(supabase, raw.photo_path),
    isActive: raw.is_active,
  };
}

function mapElection(
  supabase: Awaited<ReturnType<typeof createClient>>,
  raw: RawElection,
  positions: RawPosition[],
  candidates: RawCandidate[],
  dptCount: number,
): Election {
  const candidatesByPosition = new Map<string, Candidate[]>();
  for (const rawCand of candidates) {
    const mapped = mapCandidate(supabase, rawCand);
    const list = candidatesByPosition.get(rawCand.position_id) ?? [];
    list.push(mapped);
    candidatesByPosition.set(rawCand.position_id, list);
  }

  const mappedPositions: Position[] = [...positions]
    .sort((a, b) => a.display_order - b.display_order)
    .map((pos) => ({
      id: pos.id,
      electionId: pos.election_id,
      name: pos.name,
      displayOrder: pos.display_order,
      isActive: pos.is_active,
      candidates: (candidatesByPosition.get(pos.id) ?? []).sort(
        (a, b) => (a.number ?? Number.MAX_SAFE_INTEGER) - (b.number ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name),
      ),
    }));

  return {
    id: raw.id,
    name: raw.name,
    academicYear: raw.period_key,
    status: raw.status,
    positions: mappedPositions,
    dptCount,
    createdAt: formatDate(raw.created_at),
    scheduledOpenAt: raw.scheduled_open_at
      ? formatTimestamp(raw.scheduled_open_at)
      : undefined,
    scheduledOpenAtInput: formatDateTimeLocalWib(raw.scheduled_open_at),
    openedAt: raw.opened_at ? formatTimestamp(raw.opened_at) : undefined,
    openedBy: raw.opened_by ?? undefined,
    closedAt: raw.closed_at ? formatTimestamp(raw.closed_at) : undefined,
    closedBy: raw.closed_by ?? undefined,
    lockedAt: raw.locked_at ? formatTimestamp(raw.locked_at) : undefined,
    lockedBy: raw.locked_by ?? undefined,
  };
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  BOOTSTRAP_FIRST_ADMIN: "Bootstrap Admin pertama",
  MANAGE_STAFF_ACCESS: "Mengubah akses staf",
  TRANSITION_ELECTION_OPEN: "Membuka periode",
  ELECTION_AUTO_OPENED: "Membuka periode otomatis (jadwal)",
  TRANSITION_ELECTION_CLOSED: "Menutup periode",
  TRANSITION_ELECTION_LOCKED: "Mengunci periode",
  ELECTION_DELETED: "Menghapus periode",
  IMPORT_DPT_BATCH: "Mengimpor massal DPT",
  ADD_DPT_VOTER: "Menambahkan DPT susulan",
  UPDATE_DPT_VOTER: "Mengoreksi data DPT",
  DELETE_DPT_VOTER: "Menghapus data DPT",
  EXPORT_RESULTS_CSV: "Mengekspor CSV hasil agregat",
  EXPORT_PARTICIPANTS_CSV: "Mengekspor CSV partisipasi DPT",
  VALIDATE_PARTICIPANT: "Memvalidasi partisipan (v1)",
};

function formatAuditAction(raw: string): string {
  return AUDIT_ACTION_LABELS[raw] ?? raw;
}

function formatAuditActor(raw: RawAudit): string {
  if (raw.actor_role === "ADMIN") return "Admin";
  if (raw.actor_role === "VALIDATOR") return "Validator";
  return "Sistem";
}

const GLOBAL_AUDIT_ACTIONS = new Set([
  "BOOTSTRAP_FIRST_ADMIN",
  "MANAGE_STAFF_ACCESS",
]);

function resolveAuditPeriod(
  raw: RawAudit,
  deletedElectionNames: Map<string, string>,
): { periodFallback?: string; isGlobal: boolean } {
  if (raw.election_id) {
    return {
      periodFallback: readMetaString(raw.metadata, "election_name") ?? undefined,
      isGlobal: false,
    };
  }

  if (
    GLOBAL_AUDIT_ACTIONS.has(raw.action) ||
    raw.target_type === "staff_access"
  ) {
    return { periodFallback: "Global", isGlobal: true };
  }

  const deletedName = readMetaString(raw.metadata, "deleted_election_name");
  if (deletedName) return { periodFallback: deletedName, isGlobal: false };

  const electionName = readMetaString(raw.metadata, "election_name");
  if (electionName) return { periodFallback: electionName, isGlobal: false };

  if (raw.target_id) {
    const matchedDeleted = deletedElectionNames.get(raw.target_id);
    if (matchedDeleted) {
      return { periodFallback: matchedDeleted, isGlobal: false };
    }
  }

  const periodKey =
    readMetaString(raw.metadata, "deleted_period_key") ??
    readMetaString(raw.metadata, "period_key");
  if (periodKey) {
    return { periodFallback: `Periode ${periodKey}`, isGlobal: false };
  }

  return { periodFallback: "Periode terhapus", isGlobal: false };
}

function readMetaString(
  metadata: Record<string, unknown> | null,
  key: string,
): string | null {
  if (!metadata) return null;
  const val = metadata[key];
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : null;
}

function readMetaNumber(
  metadata: Record<string, unknown> | null,
  key: string,
): number | null {
  if (!metadata) return null;
  const val = metadata[key];
  return typeof val === "number" && Number.isFinite(val) ? val : null;
}

function formatAuditTarget(raw: RawAudit): string {
  const email = readMetaString(raw.metadata, "email_normalized");
  const nim = readMetaString(raw.metadata, "nim");
  const fullName = readMetaString(raw.metadata, "full_name");
  const periodKey = readMetaString(raw.metadata, "period_key");
  const electionStatus = readMetaString(raw.metadata, "election_status");
  const inserted = readMetaNumber(raw.metadata, "inserted_rows");
  const reason = raw.reason?.trim() || null;

  if (raw.action.startsWith("TRANSITION_ELECTION_")) {
    const previousStatus = readMetaString(raw.metadata, "previous_status");
    const newStatus = readMetaString(raw.metadata, "new_status");
    if (previousStatus && newStatus) {
      const transition = `${previousStatus} → ${newStatus}`;
      return reason ? `${transition} — ${reason}` : transition;
    }
  }

  if (raw.action === "ELECTION_AUTO_OPENED") {
    const scheduledOpenAt = readMetaString(raw.metadata, "scheduled_open_at");
    return scheduledOpenAt
      ? `DRAFT → OPEN (Jadwal ${formatTimestamp(scheduledOpenAt)} WIB)`
      : "DRAFT → OPEN (Otomatis)";
  }

  if (raw.action === "ELECTION_DELETED") {
    const previousStatus = readMetaString(raw.metadata, "previous_status");
    const dptCount = readMetaNumber(raw.metadata, "dpt_count");
    const votedCount = readMetaNumber(raw.metadata, "voted_count");
    const summaryParts: string[] = [];
    if (previousStatus) summaryParts.push(`Dari ${previousStatus}`);
    if (dptCount !== null) {
      summaryParts.push(
        votedCount !== null && votedCount > 0
          ? `${dptCount} DPT (${votedCount} suara)`
          : `${dptCount} DPT`,
      );
    }
    const summary = summaryParts.join(" · ");
    if (summary && reason) return `${summary} — ${reason}`;
    if (summary) return summary;
    if (reason) return reason;
  }

  if (raw.action === "EXPORT_RESULTS_CSV") {
    return electionStatus
      ? `Status periode: ${electionStatus}`
      : "Laporan hasil agregat";
  }
  if (raw.action === "EXPORT_PARTICIPANTS_CSV") {
    return electionStatus
      ? `Status periode: ${electionStatus}`
      : "Daftar partisipasi";
  }

  if (raw.action === "IMPORT_DPT_BATCH" && inserted !== null) {
    const received = readMetaNumber(raw.metadata, "received_rows");
    return received !== null && received !== inserted
      ? `${inserted} dari ${received} baris masuk`
      : `${inserted} baris masuk`;
  }
  if (raw.action === "UPDATE_DPT_VOTER" && nim) {
    const afterObj = raw.metadata?.after;
    const afterFullName =
      afterObj && typeof afterObj === "object"
        ? readMetaString(afterObj as Record<string, unknown>, "full_name")
        : null;
    return afterFullName ? `${nim} — ${afterFullName}` : nim;
  }
  if (nim && fullName) return `${nim} — ${fullName}`;
  if (nim) return nim;
  if (email) {
    const role = readMetaString(raw.metadata, "role");
    const isActive = raw.metadata?.is_active;
    if (role && typeof isActive === "boolean") {
      return `${email} (${role}, ${isActive ? "Aktif" : "Nonaktif"})`;
    }
    return email;
  }
  if (periodKey) return `Periode ${periodKey}`;
  if (raw.target_id) return raw.target_id;
  return raw.target_type;
}

async function fetchDptCountForElection(
  supabase: Awaited<ReturnType<typeof createClient>>,
  electionId: string,
): Promise<number> {
  const { count, error } = await supabase
    .from("election_dpt")
    .select("id", { count: "exact", head: true })
    .eq("election_id", electionId);

  if (error || count === null) return 0;
  return count;
}

export async function getElections(): Promise<Election[]> {
  const supabase = await createClient();
  const { data: electionsData, error } = await supabase
    .from("elections")
    .select(
      "id, name, period_key, status, created_at, scheduled_open_at, opened_at, opened_by, closed_at, closed_by, locked_at, locked_by",
    )
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(mapPgError(error, "Gagal memuat daftar periode."));
  }

  const rawElections = (electionsData ?? []) as RawElection[];
  if (rawElections.length === 0) return [];

  const electionIds = rawElections.map((item) => item.id);

  const [positionsRes, candidatesRes, dptCounts] = await Promise.all([
    supabase
      .from("election_positions")
      .select("id, election_id, name, display_order, is_active")
      .in("election_id", electionIds),
    supabase
      .from("candidates")
      .select(
        "id, election_id, position_id, candidate_number, name, photo_path, profile, vision, mission, work_program, is_active",
      )
      .in("election_id", electionIds),
    Promise.all(
      electionIds.map(async (id) => ({
        id,
        count: await fetchDptCountForElection(supabase, id),
      })),
    ),
  ]);

  const rawPositions = (positionsRes.data ?? []) as RawPosition[];
  const rawCandidates = (candidatesRes.data ?? []) as RawCandidate[];
  const countMap = new Map(dptCounts.map((item) => [item.id, item.count]));

  return rawElections.map((election) =>
    mapElection(
      supabase,
      election,
      rawPositions.filter((pos) => pos.election_id === election.id),
      rawCandidates.filter((cand) => cand.election_id === election.id),
      countMap.get(election.id) ?? 0,
    ),
  );
}

export async function getElection(id: string): Promise<Election | undefined> {
  if (!isUuid(id)) return undefined;
  const supabase = await createClient();

  const { data: electionData, error } = await supabase
    .from("elections")
    .select(
      "id, name, period_key, status, created_at, scheduled_open_at, opened_at, opened_by, closed_at, closed_by, locked_at, locked_by",
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !electionData) return undefined;

  const [positionsRes, candidatesRes, dptCount] = await Promise.all([
    supabase
      .from("election_positions")
      .select("id, election_id, name, display_order, is_active")
      .eq("election_id", id)
      .order("display_order", { ascending: true }),
    supabase
      .from("candidates")
      .select(
        "id, election_id, position_id, candidate_number, name, photo_path, profile, vision, mission, work_program, is_active",
      )
      .eq("election_id", id),
    fetchDptCountForElection(supabase, id),
  ]);

  return mapElection(
    supabase,
    electionData as RawElection,
    (positionsRes.data ?? []) as RawPosition[],
    (candidatesRes.data ?? []) as RawCandidate[],
    dptCount,
  );
}

export async function getActiveOpenElection(): Promise<Election | undefined> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("elections")
    .select("id")
    .eq("status", "OPEN")
    .maybeSingle();

  if (error || !data) return undefined;
  return getElection((data as { id: string }).id);
}

export async function getElectionDpt(electionId: string): Promise<DptVoter[]> {
  if (!isUuid(electionId)) return [];
  const supabase = await createClient();

  const allRows: RawDpt[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("election_dpt")
      .select(
        "id, election_id, nim, full_name, faculty, study_program, gender, cohort_year, email_normalized, voted_at, source, added_by, added_at, notes",
      )
      .eq("election_id", electionId)
      .order("cohort_year", { ascending: true, nullsFirst: false })
      .order("nim", { ascending: true })
      .range(offset, offset + DPT_PAGE_SIZE - 1);

    if (error) {
      throw new Error(mapPgError(error, "Gagal memuat daftar DPT periode ini."));
    }

    const chunk = (data ?? []) as RawDpt[];
    allRows.push(...chunk);
    if (chunk.length < DPT_PAGE_SIZE) break;
    offset += DPT_PAGE_SIZE;
  }

  return allRows.map((row) => ({
    id: row.id,
    electionId: row.election_id,
    nim: row.nim,
    fullName: row.full_name,
    faculty: row.faculty,
    studyProgram: row.study_program,
    gender: row.gender === "L" || row.gender === "P" ? row.gender : null,
    cohortYear: row.cohort_year,
    emailNormalized: row.email_normalized,
    votedAt: row.voted_at ? formatTimestamp(row.voted_at) : null,
    source: row.source,
    addedBy: row.added_by,
    addedAt: formatTimestamp(row.added_at),
    notes: row.notes,
    voterStatus: row.voted_at ? "VOTED" : "BELUM_MEMILIH",
  }));
}

type RawCohortRow = {
  cohort_year: number | null;
  total_dpt: number;
  voted_count: number;
  turnout_percent: number;
};

type RawFacultyRow = {
  faculty: string;
  total_dpt: number;
  voted_count: number;
  turnout_percent: number;
};

type RawStudyProgramRow = {
  faculty: string;
  study_program: string;
  total_dpt: number;
  voted_count: number;
  turnout_percent: number;
};

type RawStatsRpc = {
  total_dpt: number;
  voted_count: number;
  unvoted_count: number;
  turnout_percent: number;
  import_count: number;
  validator_added_count: number;
  admin_added_count: number;
  by_cohort: RawCohortRow[];
  by_faculty: RawFacultyRow[];
  by_study_program: RawStudyProgramRow[];
};

export async function getStats(electionId: string): Promise<ParticipationStats> {
  if (!isUuid(electionId)) {
    return {
      totalDpt: 0,
      votedCount: 0,
      unvotedCount: 0,
      turnoutPercent: 0,
      importCount: 0,
      validatorAddedCount: 0,
      adminAddedCount: 0,
      byCohort: [],
      byFaculty: [],
      byStudyProgram: [],
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "get_election_participation_stats",
    {
      p_election_id: electionId,
    },
  );

  if (error || !data) {
    throw new Error(mapPgError(error, "Gagal memuat statistik turnout DPT."));
  }

  const raw = data as RawStatsRpc;
  const byCohort: CohortTurnout[] = (raw.by_cohort ?? []).map((item) => ({
    cohortYear: item.cohort_year,
    totalDpt: Number(item.total_dpt ?? 0),
    votedCount: Number(item.voted_count ?? 0),
    turnoutPercent: Number(item.turnout_percent ?? 0),
  }));
  const byFaculty: FacultyTurnout[] = (raw.by_faculty ?? []).map((item) => ({
    faculty: item.faculty,
    totalDpt: Number(item.total_dpt ?? 0),
    votedCount: Number(item.voted_count ?? 0),
    turnoutPercent: Number(item.turnout_percent ?? 0),
  }));
  const byStudyProgram: StudyProgramTurnout[] = (raw.by_study_program ?? []).map(
    (item) => ({
      faculty: item.faculty,
      studyProgram: item.study_program,
      totalDpt: Number(item.total_dpt ?? 0),
      votedCount: Number(item.voted_count ?? 0),
      turnoutPercent: Number(item.turnout_percent ?? 0),
    }),
  );

  return {
    totalDpt: Number(raw.total_dpt ?? 0),
    votedCount: Number(raw.voted_count ?? 0),
    unvotedCount: Number(raw.unvoted_count ?? 0),
    turnoutPercent: Number(raw.turnout_percent ?? 0),
    importCount: Number(raw.import_count ?? 0),
    validatorAddedCount: Number(raw.validator_added_count ?? 0),
    adminAddedCount: Number(raw.admin_added_count ?? 0),
    byCohort,
    byFaculty,
    byStudyProgram,
  };
}

type RawResultsRpc = {
  positions: Array<{
    position_id: string;
    position_name: string;
    display_order: number;
    total_position_votes: number;
    candidates: Array<{
      candidate_id: string;
      candidate_number: number | null;
      candidate_name: string;
      vote_count: number;
    }>;
  }>;
};

export async function getResults(electionId: string): Promise<PositionResult[]> {
  if (!isUuid(electionId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_election_results", {
    p_election_id: electionId,
  });

  if (error || !data) {
    throw new Error(
      mapPgError(error, "Gagal memuat rekapitulasi hasil agregat."),
    );
  }

  const raw = data as RawResultsRpc;
  return (raw.positions ?? []).map((pos) => ({
    positionId: pos.position_id,
    positionName: pos.position_name,
    displayOrder: Number(pos.display_order ?? 0),
    totalVotes: Number(pos.total_position_votes ?? 0),
    candidates: (pos.candidates ?? []).map((cand) => ({
      candidateId: cand.candidate_id,
      candidateNumber: cand.candidate_number,
      candidateName: cand.candidate_name,
      votes: Number(cand.vote_count ?? 0),
    })),
  }));
}

export async function getStaff(): Promise<StaffMember[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff_access")
    .select("id, email_normalized, role, is_active, created_at, updated_at")
    .order("role", { ascending: true })
    .order("email_normalized", { ascending: true });

  if (error) {
    throw new Error(mapPgError(error, "Gagal memuat daftar akses staf."));
  }

  return ((data ?? []) as RawStaff[]).map((item) => ({
    id: item.id,
    email: item.email_normalized,
    role: item.role,
    isActive: item.is_active,
    createdAt: formatDate(item.created_at),
    updatedAt: formatTimestamp(item.updated_at),
  }));
}

export async function getAudits(): Promise<AuditEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("audit_logs")
    .select(
      "id, actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    throw new Error(mapPgError(error, "Gagal memuat riwayat audit log."));
  }

  const rows = (data ?? []) as RawAudit[];
  const deletedElectionNames = new Map<string, string>();
  for (const row of rows) {
    if (row.action === "ELECTION_DELETED" && row.target_id) {
      const deletedName = readMetaString(row.metadata, "deleted_election_name");
      if (deletedName) {
        deletedElectionNames.set(row.target_id, deletedName);
      }
    }
  }

  return rows.map((row) => {
    const period = resolveAuditPeriod(row, deletedElectionNames);
    return {
      id: row.id,
      rawAction: row.action,
      action: formatAuditAction(row.action),
      actor: formatAuditActor(row),
      actorRole: row.actor_role,
      target: formatAuditTarget(row),
      reason: row.reason,
      electionId: row.election_id ?? undefined,
      periodFallback: period.periodFallback,
      isGlobal: period.isGlobal,
      createdAt: formatTimestamp(row.created_at),
    };
  });
}

export async function createElection(
  name: string,
  academicYear: string,
  actorUserId: string,
  scheduledOpenAt: string | null = null,
): Promise<{ id: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("elections")
    .insert({
      name: name.trim(),
      period_key: academicYear.trim(),
      status: "DRAFT",
      created_by: actorUserId,
      scheduled_open_at: scheduledOpenAt,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(mapPgError(error, "Gagal membuat periode baru."));
  }

  return { id: (data as { id: string }).id };
}

export async function updateElection(
  id: string,
  name: string,
  academicYear: string,
  scheduledOpenAt: string | null = null,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("elections")
    .update({
      name: name.trim(),
      period_key: academicYear.trim(),
      scheduled_open_at: scheduledOpenAt,
    })
    .eq("id", id);

  if (error) {
    throw new Error(mapPgError(error, "Gagal memperbarui informasi periode."));
  }
}

export async function deleteElection(
  id: string,
  reason: string,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_election", {
    p_election_id: id,
    p_reason: reason.trim(),
  });

  if (error) {
    throw new Error(mapPgError(error, "Gagal menghapus periode pemilihan."));
  }
}

export async function transitionElection(
  id: string,
  status: "OPEN" | "CLOSED" | "LOCKED",
  reason?: string,
): Promise<void> {
  const supabase = await createClient();
  const rpcName =
    status === "OPEN"
      ? "open_election"
      : status === "CLOSED"
        ? "close_election"
        : "lock_election";

  const { error } = await supabase.rpc(rpcName, {
    p_election_id: id,
    p_reason: reason?.trim() || null,
  });

  if (error) {
    throw new Error(mapPgError(error, "Gagal mengubah status periode."));
  }
}

export async function addPosition(
  electionId: string,
  name: string,
  displayOrder: number,
  actorUserId: string,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("election_positions").insert({
    election_id: electionId,
    name: name.trim(),
    display_order: displayOrder,
    is_active: true,
    created_by: actorUserId,
  });

  if (error) {
    throw new Error(mapPgError(error, "Gagal menambahkan jabatan."));
  }
}

export async function updatePosition(
  electionId: string,
  positionId: string,
  name: string,
  displayOrder: number,
  isActive: boolean,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("election_positions")
    .update({
      name: name.trim(),
      display_order: displayOrder,
      is_active: isActive,
    })
    .eq("id", positionId)
    .eq("election_id", electionId);

  if (error) {
    throw new Error(mapPgError(error, "Gagal memperbarui jabatan."));
  }
}

export async function deletePosition(
  electionId: string,
  positionId: string,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("election_positions")
    .delete()
    .eq("id", positionId)
    .eq("election_id", electionId);

  if (error) {
    throw new Error(mapPgError(error, "Gagal menghapus jabatan."));
  }
}

export type CandidateInput = {
  name: string;
  number?: number;
  profile: string;
  vision: string;
  mission: string;
  workProgram: string;
  photoPath?: string;
  removePhoto?: boolean;
  isActive?: boolean;
};

async function removeStorageObjectQuietly(
  supabase: Awaited<ReturnType<typeof createClient>>,
  path: string | null | undefined,
): Promise<void> {
  if (!path || /^https?:\/\//i.test(path)) return;
  await supabase.storage.from(CANDIDATE_PHOTOS_BUCKET).remove([path]);
}

export async function addCandidate(
  electionId: string,
  positionId: string,
  input: CandidateInput,
  actorUserId: string,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("candidates").insert({
    election_id: electionId,
    position_id: positionId,
    candidate_number: input.number ?? null,
    name: input.name.trim(),
    photo_path: input.photoPath?.trim() || null,
    profile: input.profile.trim() || null,
    vision: input.vision.trim() || null,
    mission: input.mission.trim() || null,
    work_program: input.workProgram.trim() || null,
    is_active: input.isActive ?? true,
    created_by: actorUserId,
  });

  if (error) {
    throw new Error(mapPgError(error, "Gagal menambahkan kandidat."));
  }
}

export async function updateCandidate(
  electionId: string,
  positionId: string,
  candidateId: string,
  input: CandidateInput,
): Promise<void> {
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("candidates")
    .select("photo_path")
    .eq("id", candidateId)
    .eq("election_id", electionId)
    .eq("position_id", positionId)
    .maybeSingle();

  const oldPath = (existing as { photo_path: string | null } | null)?.photo_path;
  const nextPath = input.removePhoto
    ? null
    : input.photoPath !== undefined && input.photoPath.trim().length > 0
      ? input.photoPath.trim()
      : (oldPath ?? null);

  const { error } = await supabase
    .from("candidates")
    .update({
      candidate_number: input.number ?? null,
      name: input.name.trim(),
      photo_path: nextPath,
      profile: input.profile.trim() || null,
      vision: input.vision.trim() || null,
      mission: input.mission.trim() || null,
      work_program: input.workProgram.trim() || null,
      is_active: input.isActive ?? true,
    })
    .eq("id", candidateId)
    .eq("election_id", electionId)
    .eq("position_id", positionId);

  if (error) {
    throw new Error(mapPgError(error, "Gagal memperbarui kandidat."));
  }

  if (oldPath && oldPath !== nextPath) {
    await removeStorageObjectQuietly(supabase, oldPath);
  }
}

export async function deleteCandidate(
  electionId: string,
  positionId: string,
  candidateId: string,
): Promise<void> {
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("candidates")
    .select("photo_path")
    .eq("id", candidateId)
    .eq("election_id", electionId)
    .eq("position_id", positionId)
    .maybeSingle();

  const oldPath = (existing as { photo_path: string | null } | null)?.photo_path;

  const { error } = await supabase
    .from("candidates")
    .delete()
    .eq("id", candidateId)
    .eq("election_id", electionId)
    .eq("position_id", positionId);

  if (error) {
    throw new Error(mapPgError(error, "Gagal menghapus kandidat."));
  }

  if (oldPath) {
    await removeStorageObjectQuietly(supabase, oldPath);
  }
}

export async function importDptBatch(
  electionId: string,
  rows: DptImportRowInput[],
): Promise<{ receivedRows: number; insertedRows: number; skippedRows: number }> {
  const supabase = await createClient();
  // Explicitly whitelist allowed fields — never forward `agama`
  const sanitizedRows = rows.map((row) => ({
    nim: row.nim.trim(),
    full_name: row.full_name.trim(),
    faculty: row.faculty?.trim() || null,
    study_program: row.study_program?.trim() || null,
    gender:
      row.gender === "L" || row.gender === "P" ? (row.gender as DptGender) : null,
    cohort_year:
      typeof row.cohort_year === "number" &&
      Number.isInteger(row.cohort_year) &&
      row.cohort_year >= 2014 &&
      row.cohort_year <= 2100
        ? row.cohort_year
        : null,
  }));

  let totalReceived = 0;
  let totalInserted = 0;

  for (let i = 0; i < sanitizedRows.length; i += DPT_IMPORT_CHUNK_SIZE) {
    const chunk = sanitizedRows.slice(i, i + DPT_IMPORT_CHUNK_SIZE);
    const { data, error } = await supabase.rpc("import_dpt_batch", {
      p_election_id: electionId,
      p_rows: chunk,
    });

    if (error || !data) {
      throw new Error(
        mapPgError(error, "Gagal mengimpor data DPT ke database."),
      );
    }

    const res = data as { received_rows?: number; inserted_rows?: number };
    totalReceived += Number(res.received_rows ?? chunk.length);
    totalInserted += Number(res.inserted_rows ?? 0);
  }

  return {
    receivedRows: totalReceived,
    insertedRows: totalInserted,
    skippedRows: Math.max(0, totalReceived - totalInserted),
  };
}

export async function addDptVoter(
  electionId: string,
  input: DptVoterInput,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_dpt_voter", {
    p_election_id: electionId,
    p_nim: input.nim.trim(),
    p_full_name: input.fullName.trim(),
    p_faculty: input.faculty?.trim() || null,
    p_study_program: input.studyProgram?.trim() || null,
    p_gender: input.gender ?? null,
    p_cohort_year: input.cohortYear ?? null,
    p_notes: input.notes?.trim() || null,
  });

  if (error) {
    throw new Error(mapPgError(error, "Gagal menambahkan NIM ke DPT."));
  }
}

export async function updateDptVoter(
  dptId: string,
  input: DptVoterUpdateInput,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_dpt_voter", {
    p_dpt_id: dptId,
    p_full_name: input.fullName.trim(),
    p_faculty: input.faculty?.trim() || null,
    p_study_program: input.studyProgram?.trim() || null,
    p_gender: input.gender ?? null,
    p_cohort_year: input.cohortYear ?? null,
    p_notes: input.notes?.trim() || null,
    p_reason: input.reason?.trim() || null,
  });

  if (error) {
    throw new Error(mapPgError(error, "Gagal mengoreksi data DPT."));
  }
}

export async function deleteDptVoter(
  dptId: string,
  reason?: string | null,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_dpt_voter", {
    p_dpt_id: dptId,
    p_reason: reason?.trim() || null,
  });

  if (error) {
    throw new Error(mapPgError(error, "Gagal menghapus data DPT."));
  }
}

export async function manageStaff(
  email: string,
  role: StaffRole,
  isActive: boolean,
  reason?: string,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("manage_staff_access", {
    p_email: email.trim().toLowerCase(),
    p_role: role,
    p_is_active: isActive,
    p_reason: reason?.trim() || null,
  });

  if (error) {
    throw new Error(mapPgError(error, "Gagal memperbarui akses staf."));
  }
}

export async function exportResultsCsv(electionId: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("export_election_results_csv", {
    p_election_id: electionId,
  });

  if (error || typeof data !== "string") {
    throw new Error(
      mapPgError(error, "Gagal mengekspor CSV hasil agregat."),
    );
  }

  return data;
}

export async function exportParticipantsCsv(electionId: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("export_participants_csv", {
    p_election_id: electionId,
  });

  if (error || typeof data !== "string") {
    throw new Error(
      mapPgError(error, "Gagal mengekspor CSV partisipasi DPT."),
    );
  }

  return data;
}
