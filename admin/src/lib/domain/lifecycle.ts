import type { Election, ElectionStatus } from "./types";

const transitions: Record<ElectionStatus, ElectionStatus | null> = {
  DRAFT: "OPEN",
  OPEN: "CLOSED",
  CLOSED: "LOCKED",
  LOCKED: null,
};

export function nextStatus(status: ElectionStatus): ElectionStatus | null {
  return transitions[status];
}

export function canEditConfig(status: ElectionStatus): boolean {
  return status === "DRAFT";
}

export function canViewStatistics(status: ElectionStatus): boolean {
  return status === "OPEN" || status === "CLOSED";
}

export function canViewResults(status: ElectionStatus): boolean {
  return status === "CLOSED" || status === "LOCKED";
}

export function canOpenElection(election: Election, otherElections: Election[]): string[] {
  const errors: string[] = [];
  if (otherElections.some((item) => item.status === "OPEN" && item.id !== election.id)) {
    errors.push("Tutup periode OPEN lain sebelum membuka periode ini.");
  }
  if (election.positions.length === 0) {
    errors.push("Tambahkan minimal satu jabatan.");
  }
  const missingCandidates = election.positions
    .filter((position) => position.isActive && !position.candidates.some((candidate) => candidate.isActive))
    .map((position) => position.name);
  if (missingCandidates.length > 0) {
    errors.push(`Jabatan tanpa kandidat aktif: ${missingCandidates.join(", ")}.`);
  }
  return errors;
}

export function canTransition(election: Election, status: ElectionStatus, all: Election[]): string[] {
  if (nextStatus(election.status) !== status) {
    return [`Transisi ${election.status} ke ${status} tidak diizinkan.`];
  }
  if (status === "OPEN") return canOpenElection(election, all);
  return [];
}
