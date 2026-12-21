import type {
  AuditCategory,
  AuditEntry,
  Election,
  ElectionStatus,
  ParticipationStats,
  Position,
  PositionResult,
  StaffMember,
} from "@/lib/domain/types";
import { canTransition } from "@/lib/domain/lifecycle";

type MockState = {
  elections: Election[];
  staff: StaffMember[];
  audits: AuditEntry[];
  stats: Record<string, ParticipationStats>;
  results: Record<string, PositionResult[]>;
};

const ACTOR_LABEL = "Admin KMK";
const globalKey = "__soraKmkAdminMockState";
const globalScope = globalThis as typeof globalThis & { [globalKey]?: MockState };

function nowStamp(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mi = String(now.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

function sortPositions(positions: Position[]): Position[] {
  return [...positions].sort((a, b) => a.displayOrder - b.displayOrder);
}

function seedState(): MockState {
  const makeCandidate = (
    id: string,
    positionId: string,
    name: string,
    number: number,
  ) => ({
    id,
    positionId,
    name,
    number,
    profile: `Profil singkat ${name}, mahasiswa aktif KMK ITERA.`,
    vision: `Mewujudkan pelayanan KMK ITERA yang inklusif dan bertumbuh bersama.`,
    mission: `Memperkuat pembinaan rohani, kolaborasi antarangkatan, dan transparansi organisasi.`,
    workProgram: `Penguatan komunitas doa, forum kaderisasi, dan kegiatan sosial berkala.`,
    photoPath: undefined,
    isActive: true,
  });

  const makePosition = (
    id: string,
    electionId: string,
    name: string,
    displayOrder: number,
    names: string[],
  ): Position => ({
    id,
    electionId,
    name,
    displayOrder,
    isActive: true,
    candidates: names.map((candidate, index) =>
      makeCandidate(`${id}-c${index + 1}`, id, candidate, index + 1),
    ),
  });

  const draft: Election = {
    id: "periode-draft",
    name: "Pemilu KMK 2026/2027",
    academicYear: "2026/2027",
    status: "DRAFT",
    createdAt: "2026-10-01",
    positions: [makePosition("draft-p1", "periode-draft", "Ketua Umum", 1, [])],
  };

  const open: Election = {
    id: "periode-open",
    name: "Pemilu KMK 2025/2026",
    academicYear: "2025/2026",
    status: "OPEN",
    createdAt: "2025-10-01",
    openedAt: "2025-10-05 09:30",
    openedBy: ACTOR_LABEL,
    positions: [
      makePosition("open-p1", "periode-open", "Ketua Umum", 1, [
        "Maria Lestari",
        "Yohanes Putra",
      ]),
      makePosition("open-p2", "periode-open", "Sekretaris", 2, [
        "Clara Anjani",
        "Benediktus Pratama",
      ]),
    ],
  };

  const closed: Election = {
    id: "periode-closed",
    name: "Pemilu KMK 2024/2025",
    academicYear: "2024/2025",
    status: "CLOSED",
    createdAt: "2024-10-01",
    openedAt: "2024-10-05 09:00",
    openedBy: ACTOR_LABEL,
    closedAt: "2024-10-06 17:00",
    closedBy: ACTOR_LABEL,
    positions: [
      makePosition("closed-p1", "periode-closed", "Ketua Umum", 1, [
        "Andreas Wijaya",
        "Theresia Nadia",
      ]),
    ],
  };

  const locked: Election = {
    id: "periode-locked",
    name: "Pemilu KMK 2023/2024",
    academicYear: "2023/2024",
    status: "LOCKED",
    createdAt: "2023-10-01",
    openedAt: "2023-10-05 09:00",
    openedBy: ACTOR_LABEL,
    closedAt: "2023-10-06 17:00",
    closedBy: ACTOR_LABEL,
    lockedAt: "2023-10-08 11:15",
    lockedBy: ACTOR_LABEL,
    positions: [
      makePosition("locked-p1", "periode-locked", "Ketua Umum", 1, [
        "Fransiskus Budi",
        "Agatha Putri",
      ]),
    ],
  };

  return {
    elections: [draft, open, closed, locked],
    staff: [
      { id: "admin-1", email: "admin@kmk.itera.ac.id", role: "ADMIN", isActive: true },
      {
        id: "validator-1",
        email: "validator1@kmk.itera.ac.id",
        role: "VALIDATOR",
        isActive: true,
      },
      {
        id: "validator-2",
        email: "validator2@kmk.itera.ac.id",
        role: "VALIDATOR",
        isActive: false,
      },
    ],
    audits: [
      {
        id: "audit-1",
        category: "lifecycle",
        action: "Membuka periode",
        actor: ACTOR_LABEL,
        target: open.name,
        electionId: open.id,
        createdAt: "2025-10-05 09:30",
      },
      {
        id: "audit-2",
        category: "staff",
        action: "Menambahkan Validator",
        actor: ACTOR_LABEL,
        target: "validator1@kmk.itera.ac.id",
        createdAt: "2025-10-03 14:10",
      },
      {
        id: "audit-3",
        category: "config",
        action: "Menambahkan jabatan",
        actor: ACTOR_LABEL,
        target: "Ketua Umum",
        electionId: draft.id,
        createdAt: "2026-10-01 10:15",
      },
      {
        id: "audit-4",
        category: "export",
        action: "Mengekspor CSV hasil agregat",
        actor: ACTOR_LABEL,
        target: closed.name,
        electionId: closed.id,
        createdAt: "2024-10-07 09:45",
      },
      {
        id: "audit-5",
        category: "lifecycle",
        action: "Mengunci periode",
        actor: ACTOR_LABEL,
        target: locked.name,
        electionId: locked.id,
        createdAt: "2023-10-08 11:15",
      },
    ],
    stats: {
      [open.id]: { totalParticipants: 128, pending: 24, validatedNotVoted: 36, voted: 68 },
      [closed.id]: { totalParticipants: 142, pending: 0, validatedNotVoted: 4, voted: 138 },
      [locked.id]: { totalParticipants: 126, pending: 0, validatedNotVoted: 6, voted: 120 },
    },
    results: {
      [closed.id]: [
        {
          positionId: "closed-p1",
          positionName: "Ketua Umum",
          totalVotes: 138,
          candidates: [
            { candidateId: "closed-p1-c1", candidateName: "Andreas Wijaya", votes: 82 },
            { candidateId: "closed-p1-c2", candidateName: "Theresia Nadia", votes: 56 },
          ],
        },
      ],
      [locked.id]: [
        {
          positionId: "locked-p1",
          positionName: "Ketua Umum",
          totalVotes: 120,
          candidates: [
            { candidateId: "locked-p1-c1", candidateName: "Fransiskus Budi", votes: 74 },
            { candidateId: "locked-p1-c2", candidateName: "Agatha Putri", votes: 46 },
          ],
        },
      ],
    },
  };
}

export function getState(): MockState {
  if (!globalScope[globalKey]) {
    globalScope[globalKey] = seedState();
  }
  return globalScope[globalKey];
}

export function resetState(): void {
  globalScope[globalKey] = seedState();
}

export function getElection(id: string): Election | undefined {
  const election = getState().elections.find((item) => item.id === id);
  if (!election) return undefined;
  return { ...election, positions: sortPositions(election.positions) };
}

export function getElections(): Election[] {
  return getState().elections.map((item) => ({
    ...item,
    positions: sortPositions(item.positions),
  }));
}

export function getActiveOpenElection(): Election | undefined {
  const active = getState().elections.find((item) => item.status === "OPEN");
  if (!active) return undefined;
  return { ...active, positions: sortPositions(active.positions) };
}

export function getStaff(): StaffMember[] {
  return getState().staff;
}

export function getAudits(): AuditEntry[] {
  return getState().audits;
}

export function getStats(id: string): ParticipationStats | undefined {
  return getState().stats[id];
}

export function getResults(id: string): PositionResult[] | undefined {
  return getState().results[id];
}

function assertUniqueElectionLabels(
  name: string,
  academicYear: string,
  excludeId?: string,
): void {
  const normalizedName = name.trim().toLowerCase();
  const normalizedYear = academicYear.trim().toLowerCase();
  const others = getState().elections.filter((item) => item.id !== excludeId);

  if (others.some((item) => item.name.trim().toLowerCase() === normalizedName)) {
    throw new Error(`Nama periode "${name.trim()}" sudah digunakan. Gunakan nama lain.`);
  }
  if (
    others.some((item) => item.academicYear.trim().toLowerCase() === normalizedYear)
  ) {
    throw new Error(
      `Label tahun akademik "${academicYear.trim()}" sudah terdaftar pada periode lain.`,
    );
  }
}

export function createElection(name: string, academicYear: string): Election {
  const cleanName = name.trim();
  const cleanYear = academicYear.trim();
  assertUniqueElectionLabels(cleanName, cleanYear);

  const state = getState();
  const election: Election = {
    id: `periode-${Date.now()}`,
    name: cleanName,
    academicYear: cleanYear,
    status: "DRAFT",
    createdAt: new Date().toISOString().slice(0, 10),
    positions: [],
  };
  state.elections.unshift(election);
  addAudit("config", "Membuat periode", cleanName, election.id);
  return election;
}

export function updateElection(
  id: string,
  name: string,
  academicYear: string,
): Election {
  const election = requireElection(id);
  if (election.status !== "DRAFT") {
    throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  }
  const cleanName = name.trim();
  const cleanYear = academicYear.trim();
  assertUniqueElectionLabels(cleanName, cleanYear, id);

  election.name = cleanName;
  election.academicYear = cleanYear;
  addAudit("config", "Mengubah periode", cleanName, id);
  return election;
}

export function transitionElection(id: string, status: ElectionStatus): Election {
  const state = getState();
  const election = requireElection(id);
  const errors = canTransition(election, status, state.elections);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }

  const stamp = nowStamp();
  election.status = status;

  if (status === "OPEN") {
    election.openedAt = stamp;
    election.openedBy = ACTOR_LABEL;
    if (!state.stats[id]) {
      state.stats[id] = {
        totalParticipants: 0,
        pending: 0,
        validatedNotVoted: 0,
        voted: 0,
      };
    }
    addAudit("lifecycle", "Membuka periode", election.name, id);
  } else if (status === "CLOSED") {
    election.closedAt = stamp;
    election.closedBy = ACTOR_LABEL;
    if (!state.stats[id]) {
      state.stats[id] = {
        totalParticipants: 0,
        pending: 0,
        validatedNotVoted: 0,
        voted: 0,
      };
    }
    if (!state.results[id]) {
      state.results[id] = sortPositions(election.positions)
        .filter((position) => position.isActive)
        .map((position) => ({
          positionId: position.id,
          positionName: position.name,
          totalVotes: 0,
          candidates: position.candidates
            .filter((candidate) => candidate.isActive)
            .map((candidate) => ({
              candidateId: candidate.id,
              candidateName: candidate.name,
              votes: 0,
            })),
        }));
    }
    addAudit("lifecycle", "Menutup periode", election.name, id);
  } else if (status === "LOCKED") {
    election.lockedAt = stamp;
    election.lockedBy = ACTOR_LABEL;
    addAudit("lifecycle", "Mengunci periode", election.name, id);
  }

  return election;
}

function normalizeDisplayOrder(value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 1) {
    throw new Error("Urutan tampil jabatan harus berupa bilangan bulat positif.");
  }
  return value;
}

export function addPosition(
  electionId: string,
  name: string,
  displayOrder?: number,
): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") {
    throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  }
  const cleanName = name.trim();
  const nextOrder =
    election.positions.length > 0
      ? Math.max(...election.positions.map((item) => item.displayOrder)) + 1
      : 1;
  const order = normalizeDisplayOrder(displayOrder, nextOrder);
  const positionId = `${electionId}-p${Date.now()}`;
  election.positions.push({
    id: positionId,
    electionId,
    name: cleanName,
    displayOrder: order,
    isActive: true,
    candidates: [],
  });
  election.positions = sortPositions(election.positions);
  addAudit("config", "Menambahkan jabatan", cleanName, electionId);
  return election;
}

export function updatePosition(
  electionId: string,
  positionId: string,
  name: string,
  displayOrder?: number,
  isActive?: boolean,
): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") {
    throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  }
  const position = election.positions.find((item) => item.id === positionId);
  if (!position) throw new Error("Jabatan tidak ditemukan.");

  const cleanName = name.trim();
  position.name = cleanName;
  position.displayOrder = normalizeDisplayOrder(displayOrder, position.displayOrder);
  if (isActive !== undefined) {
    position.isActive = isActive;
  }
  election.positions = sortPositions(election.positions);
  addAudit("config", "Mengubah jabatan", cleanName, electionId);
  return election;
}

export function deletePosition(electionId: string, positionId: string): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") {
    throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  }
  const position = election.positions.find((item) => item.id === positionId);
  if (!position) throw new Error("Jabatan tidak ditemukan.");

  const deletedName = position.name;
  election.positions = election.positions.filter((item) => item.id !== positionId);
  addAudit("config", "Menghapus jabatan", deletedName, electionId);
  return election;
}

export type CandidateInput = {
  name: string;
  number?: number;
  profile: string;
  vision: string;
  mission: string;
  workProgram: string;
  photoPath?: string;
  isActive?: boolean;
};

function assertValidCandidateNumber(
  position: Position,
  number: number | undefined,
  excludeCandidateId?: string,
): void {
  if (number === undefined) return;
  if (!Number.isInteger(number) || number < 1) {
    throw new Error("Nomor urut kandidat harus berupa bilangan bulat minimal 1.");
  }
  const duplicate = position.candidates.find(
    (item) => item.id !== excludeCandidateId && item.number === number,
  );
  if (duplicate) {
    throw new Error(
      `Nomor urut ${number} sudah digunakan oleh ${duplicate.name} pada jabatan ini.`,
    );
  }
}

export function addCandidate(
  electionId: string,
  positionId: string,
  input: CandidateInput,
): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") {
    throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  }
  const position = election.positions.find((item) => item.id === positionId);
  if (!position) throw new Error("Jabatan tidak ditemukan.");

  assertValidCandidateNumber(position, input.number);
  position.candidates.push({
    id: `${positionId}-c${Date.now()}`,
    positionId,
    name: input.name.trim(),
    number: input.number,
    profile: input.profile.trim(),
    vision: input.vision.trim(),
    mission: input.mission.trim(),
    workProgram: input.workProgram.trim(),
    photoPath: input.photoPath,
    isActive: input.isActive ?? true,
  });
  addAudit("config", "Menambahkan kandidat", input.name.trim(), electionId);
  return election;
}

export function updateCandidate(
  electionId: string,
  positionId: string,
  candidateId: string,
  input: CandidateInput,
): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") {
    throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  }
  const position = election.positions.find((item) => item.id === positionId);
  const candidate = position?.candidates.find((item) => item.id === candidateId);
  if (!position || !candidate) throw new Error("Kandidat tidak ditemukan.");

  assertValidCandidateNumber(position, input.number, candidateId);
  candidate.name = input.name.trim();
  candidate.number = input.number;
  candidate.profile = input.profile.trim();
  candidate.vision = input.vision.trim();
  candidate.mission = input.mission.trim();
  candidate.workProgram = input.workProgram.trim();
  if (input.photoPath !== undefined) {
    candidate.photoPath = input.photoPath;
  }
  if (input.isActive !== undefined) {
    candidate.isActive = input.isActive;
  }
  addAudit("config", "Mengubah kandidat", candidate.name, electionId);
  return election;
}

export function deleteCandidate(
  electionId: string,
  positionId: string,
  candidateId: string,
): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") {
    throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  }
  const position = election.positions.find((item) => item.id === positionId);
  const candidate = position?.candidates.find((item) => item.id === candidateId);
  if (!position || !candidate) throw new Error("Kandidat tidak ditemukan.");

  const deletedName = candidate.name;
  position.candidates = position.candidates.filter((item) => item.id !== candidateId);
  addAudit("config", "Menghapus kandidat", deletedName, electionId);
  return election;
}

export function toggleStaff(id: string): StaffMember {
  const staff = getState().staff.find((item) => item.id === id);
  if (!staff) throw new Error("Validator tidak ditemukan.");
  if (staff.role === "ADMIN") {
    throw new Error("Admin utama tidak dapat dinonaktifkan.");
  }
  staff.isActive = !staff.isActive;
  addAudit(
    "staff",
    staff.isActive ? "Mengaktifkan Validator" : "Menonaktifkan Validator",
    staff.email,
  );
  return staff;
}

export function addStaff(email: string): StaffMember {
  const state = getState();
  const normalized = email.trim().toLowerCase();
  if (state.staff.some((item) => item.email.toLowerCase() === normalized)) {
    throw new Error("Email Validator sudah terdaftar.");
  }
  const staff: StaffMember = {
    id: `validator-${Date.now()}`,
    email: normalized,
    role: "VALIDATOR",
    isActive: true,
  };
  state.staff.push(staff);
  addAudit("staff", "Menambahkan Validator", normalized);
  return staff;
}

export function recordExportAudit(
  electionId: string,
  kind: "hasil" | "partisipasi",
): void {
  const election = requireElection(electionId);
  if (election.status !== "CLOSED" && election.status !== "LOCKED") {
    throw new Error("Ekspor CSV hanya tersedia setelah periode ditutup.");
  }
  const action =
    kind === "hasil"
      ? "Mengekspor CSV hasil agregat"
      : "Mengekspor CSV partisipasi";
  addAudit("export", action, election.name, electionId);
}

function requireElection(id: string): Election {
  const election = getState().elections.find((item) => item.id === id);
  if (!election) throw new Error("Periode tidak ditemukan.");
  return election;
}

function addAudit(
  category: AuditCategory,
  action: string,
  target: string,
  electionId?: string,
): void {
  getState().audits.unshift({
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category,
    action,
    target,
    electionId,
    actor: ACTOR_LABEL,
    createdAt: nowStamp(),
  });
}
