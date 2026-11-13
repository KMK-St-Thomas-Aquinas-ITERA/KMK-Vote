import type {
  AuditEntry,
  Election,
  ElectionStatus,
  ParticipationStats,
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

const globalKey = "__soraKmkAdminMockState";
const globalScope = globalThis as typeof globalThis & { [globalKey]?: MockState };

function seedState(): MockState {
  const makeCandidate = (id: string, positionId: string, name: string, number: number) => ({
    id,
    positionId,
    name,
    number,
    profile: `Profil singkat ${name}.`,
    vision: `Visi ${name}.`,
    mission: `Misi ${name}.`,
    workProgram: `Program kerja ${name}.`,
    photoPath: undefined,
    isActive: true,
  });
  const makePosition = (id: string, electionId: string, name: string, names: string[]) => ({
    id,
    electionId,
    name,
    displayOrder: Number(id.slice(-1)),
    isActive: true,
    candidates: names.map((candidate, index) => makeCandidate(`${id}-c${index + 1}`, id, candidate, index + 1)),
  });
  const draft: Election = {
    id: "periode-draft",
    name: "Pemilu KMK 2026/2027",
    academicYear: "2026/2027",
    status: "DRAFT",
    createdAt: "2026-10-01",
    positions: [makePosition("draft-p1", "periode-draft", "Ketua Umum", [])],
  };
  const open: Election = {
    id: "periode-open",
    name: "Pemilu KMK 2025/2026",
    academicYear: "2025/2026",
    status: "OPEN",
    createdAt: "2025-10-01",
    positions: [
      makePosition("open-p1", "periode-open", "Ketua Umum", ["Maria Lestari", "Yohanes Putra"]),
      makePosition("open-p2", "periode-open", "Sekretaris", ["Clara Anjani", "Benediktus"]),
    ],
  };
  const closed: Election = {
    id: "periode-closed",
    name: "Pemilu KMK 2024/2025",
    academicYear: "2024/2025",
    status: "CLOSED",
    createdAt: "2024-10-01",
    positions: [makePosition("closed-p1", "periode-closed", "Ketua Umum", ["Andreas", "Theresia"])],
  };
  const locked: Election = {
    id: "periode-locked",
    name: "Pemilu KMK 2023/2024",
    academicYear: "2023/2024",
    status: "LOCKED",
    createdAt: "2023-10-01",
    positions: [makePosition("locked-p1", "periode-locked", "Ketua Umum", ["Fransiskus", "Agatha"])],
  };
  return {
    elections: [draft, open, closed, locked],
    staff: [
      { id: "admin-1", email: "admin@kmk.itera.ac.id", role: "ADMIN", isActive: true },
      { id: "validator-1", email: "validator1@kmk.itera.ac.id", role: "VALIDATOR", isActive: true },
      { id: "validator-2", email: "validator2@kmk.itera.ac.id", role: "VALIDATOR", isActive: false },
    ],
    audits: [
      { id: "audit-1", action: "Membuka periode", actor: "Admin KMK", target: open.name, electionId: open.id, createdAt: "2026-10-05 09:30" },
      { id: "audit-2", action: "Menambahkan Validator", actor: "Admin KMK", target: "validator1@kmk.itera.ac.id", createdAt: "2026-10-03 14:10" },
    ],
    stats: {
      [open.id]: { totalParticipants: 128, pending: 24, validatedNotVoted: 36, voted: 68 },
      [closed.id]: { totalParticipants: 142, pending: 0, validatedNotVoted: 4, voted: 138 },
    },
    results: {
      [closed.id]: [
        { positionId: "closed-p1", positionName: "Ketua Umum", totalVotes: 138, candidates: [
          { candidateId: "closed-p1-c1", candidateName: "Andreas", votes: 82 },
          { candidateId: "closed-p1-c2", candidateName: "Theresia", votes: 56 },
        ] },
      ],
      [locked.id]: [
        { positionId: "locked-p1", positionName: "Ketua Umum", totalVotes: 120, candidates: [
          { candidateId: "locked-p1-c1", candidateName: "Fransiskus", votes: 74 },
          { candidateId: "locked-p1-c2", candidateName: "Agatha", votes: 46 },
        ] },
      ],
    },
  };
}

export function getState(): MockState {
  if (!globalScope[globalKey]) globalScope[globalKey] = seedState();
  return globalScope[globalKey];
}

export function resetState(): void {
  globalScope[globalKey] = seedState();
}

export function getElection(id: string): Election | undefined {
  return getState().elections.find((election) => election.id === id);
}

export function getElections(): Election[] {
  return getState().elections;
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

export function createElection(name: string, academicYear: string): Election {
  const state = getState();
  const election: Election = {
    id: `periode-${Date.now()}`,
    name,
    academicYear,
    status: "DRAFT",
    createdAt: new Date().toISOString().slice(0, 10),
    positions: [],
  };
  state.elections.unshift(election);
  addAudit("Membuat periode", name, election.id);
  return election;
}

export function updateElection(id: string, name: string, academicYear: string): Election {
  const election = requireElection(id);
  if (election.status !== "DRAFT") throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  election.name = name;
  election.academicYear = academicYear;
  addAudit("Mengubah periode", election.name, id);
  return election;
}

export function transitionElection(id: string, status: ElectionStatus): Election {
  const state = getState();
  const election = requireElection(id);
  const errors = canTransition(election, status, state.elections);
  if (errors.length > 0) throw new Error(errors.join(" "));
  election.status = status;
  addAudit(`Mengubah status menjadi ${status}`, election.name, id);
  return election;
}

export function addPosition(electionId: string, name: string): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  const positionId = `${electionId}-p${election.positions.length + 1}`;
  election.positions.push({ id: positionId, electionId, name, displayOrder: election.positions.length + 1, isActive: true, candidates: [] });
  addAudit("Menambahkan jabatan", name, electionId);
  return election;
}

export function updatePosition(electionId: string, positionId: string, name: string): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  const position = election.positions.find((item) => item.id === positionId);
  if (!position) throw new Error("Jabatan tidak ditemukan.");
  position.name = name;
  addAudit("Mengubah jabatan", name, electionId);
  return election;
}

export function deletePosition(electionId: string, positionId: string): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  election.positions = election.positions.filter((position) => position.id !== positionId);
  addAudit("Menghapus jabatan", positionId, electionId);
  return election;
}

export function addCandidate(electionId: string, positionId: string, input: { name: string; number?: number; profile: string; vision: string; mission: string; workProgram: string }): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  const position = election.positions.find((item) => item.id === positionId);
  if (!position) throw new Error("Jabatan tidak ditemukan.");
  position.candidates.push({ id: `${positionId}-c${position.candidates.length + 1}`, positionId, ...input, isActive: true });
  addAudit("Menambahkan kandidat", input.name, electionId);
  return election;
}

export function updateCandidate(electionId: string, positionId: string, candidateId: string, input: { name: string; number?: number; profile: string; vision: string; mission: string; workProgram: string }): Election {
  const election = requireElection(electionId);
  if (election.status !== "DRAFT") throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  const position = election.positions.find((item) => item.id === positionId);
  const candidate = position?.candidates.find((item) => item.id === candidateId);
  if (!candidate) throw new Error("Kandidat tidak ditemukan.");
  Object.assign(candidate, input);
  addAudit("Mengubah kandidat", input.name, electionId);
  return election;
}

export function toggleStaff(id: string): StaffMember {
  const staff = getState().staff.find((item) => item.id === id);
  if (!staff) throw new Error("Validator tidak ditemukan.");
  if (staff.role === "ADMIN") throw new Error("Admin utama tidak dapat dinonaktifkan.");
  staff.isActive = !staff.isActive;
  addAudit(staff.isActive ? "Mengaktifkan Validator" : "Menonaktifkan Validator", staff.email);
  return staff;
}

export function addStaff(email: string): StaffMember {
  const state = getState();
  if (state.staff.some((item) => item.email.toLowerCase() === email.toLowerCase())) throw new Error("Email Validator sudah terdaftar.");
  const staff = { id: `validator-${Date.now()}`, email, role: "VALIDATOR" as const, isActive: true };
  state.staff.push(staff);
  addAudit("Menambahkan Validator", email);
  return staff;
}

function requireElection(id: string): Election {
  const election = getElection(id);
  if (!election) throw new Error("Periode tidak ditemukan.");
  return election;
}

function addAudit(action: string, target: string, electionId?: string): void {
  getState().audits.unshift({ id: `audit-${Date.now()}-${Math.random()}`, action, target, electionId, actor: "Admin Demo", createdAt: new Date().toLocaleString("id-ID") });
}

