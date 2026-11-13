export type ElectionStatus = "DRAFT" | "OPEN" | "CLOSED" | "LOCKED";
export type ValidationStatus = "PENDING" | "VALIDATED";

// TODO(confirm-with-backend): align these temporary domain types with the final schema.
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
  candidates: Array<{ candidateId: string; candidateName: string; votes: number }>;
};

export type AuditEntry = {
  id: string;
  action: string;
  actor: string;
  target: string;
  electionId?: string;
  createdAt: string;
};
