import type { Election, ElectionStatus, ReadinessCheck } from "./types";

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

export function getReadinessChecks(
  election: Election,
  allElections: Election[],
): ReadinessCheck[] {
  const otherOpen = allElections.find(
    (item) => item.status === "OPEN" && item.id !== election.id,
  );
  const activePositions = election.positions.filter((item) => item.isActive);
  const missingCandidates = activePositions
    .filter((position) => !position.candidates.some((candidate) => candidate.isActive))
    .map((position) => position.name);

  return [
    {
      id: "single-open",
      label: "Tidak ada periode lain berstatus OPEN",
      passed: !otherOpen,
      detail: otherOpen
        ? `Periode "${otherOpen.name}" masih OPEN. Tutup periode tersebut terlebih dahulu.`
        : "Slot periode aktif tersedia untuk dibuka.",
    },
    {
      id: "min-position",
      label: "Minimal satu jabatan aktif terdaftar",
      passed: activePositions.length > 0,
      detail:
        activePositions.length > 0
          ? `${activePositions.length} jabatan aktif siap digunakan pada surat suara.`
          : "Tambahkan minimal satu jabatan sebelum membuka periode.",
    },
    {
      id: "min-candidate",
      label: "Setiap jabatan aktif memiliki minimal satu kandidat aktif",
      passed: activePositions.length > 0 && missingCandidates.length === 0,
      detail:
        activePositions.length === 0
          ? "Menunggu konfigurasi jabatan aktif."
          : missingCandidates.length > 0
            ? `Jabatan belum memiliki kandidat aktif: ${missingCandidates.join(", ")}.`
            : "Seluruh jabatan aktif telah memiliki kandidat aktif.",
    },
  ];
}

export function canOpenElection(
  election: Election,
  otherElections: Election[],
): string[] {
  const checks = getReadinessChecks(election, otherElections);
  return checks.filter((check) => !check.passed).map((check) => check.detail);
}

export function canTransition(
  election: Election,
  status: ElectionStatus,
  all: Election[],
): string[] {
  if (nextStatus(election.status) !== status) {
    return [`Transisi ${election.status} ke ${status} tidak diizinkan.`];
  }
  if (status === "OPEN") {
    return canOpenElection(election, all);
  }
  return [];
}
