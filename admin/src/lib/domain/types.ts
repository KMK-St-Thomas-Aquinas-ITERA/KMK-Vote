export type ElectionStatus = "DRAFT" | "OPEN" | "CLOSED" | "LOCKED";
export type ValidationStatus = "PENDING" | "VALIDATED";
export type AuditCategory = "lifecycle" | "config" | "staff" | "export";

export type ActionState = {
  error?: string;
};

export type TransitionResult = { ok: true } | { ok: false; error: string };

export type ReadinessCheck = {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
};

export type Candidate = {
  id: string;
  positionId: string;
  name: string;
  number?: number;
  profile: string;
  vision: string;
  mission: string;
  workProgram: string;
  photoPath?: string;
  isActive: boolean;
};

export type Position = {
  id: string;
  electionId: string;
  name: string;
  displayOrder: number;
  isActive: boolean;
  candidates: Candidate[];
};

export type Election = {
  id: string;
  name: string;
  academicYear: string;
  status: ElectionStatus;
  positions: Position[];
  createdAt: string;
  openedAt?: string;
  openedBy?: string;
  closedAt?: string;
  closedBy?: string;
  lockedAt?: string;
  lockedBy?: string;
};

export type StaffMember = {
  id: string;
  email: string;
  role: "ADMIN" | "VALIDATOR";
  isActive: boolean;
};

export type ParticipationStats = {
  totalParticipants: number;
  pending: number;
  validatedNotVoted: number;
  voted: number;
};

export type PositionResult = {
  positionId: string;
  positionName: string;
  totalVotes: number;
  candidates: Array<{
    candidateId: string;
    candidateName: string;
    votes: number;
  }>;
};

export type AuditEntry = {
  id: string;
  category: AuditCategory;
  action: string;
  actor: string;
  target: string;
  electionId?: string;
  createdAt: string;
};
