export type ElectionStatus = "DRAFT" | "OPEN" | "CLOSED" | "LOCKED";
export type StaffRole = "ADMIN" | "VALIDATOR";
export type DptSource = "IMPORT" | "VALIDATOR_ADDED" | "ADMIN_ADDED";
export type VoterStatus = "BELUM_MEMILIH" | "VOTED";
export type DptGender = "L" | "P";

export type ActionState = {
  error?: string;
  success?: string;
};

export type TransitionResult = { ok: true } | { ok: false; error: string };

export type CsvDownloadResult =
  | { ok: true; csv: string; filename: string }
  | { ok: false; error: string };

export type DptImportResult =
  | {
      ok: true;
      receivedRows: number;
      insertedRows: number;
      skippedRows: number;
    }
  | { ok: false; error: string };

export type ReadinessCheck = {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
};

export type AdminSession = {
  userId: string;
  email: string;
  displayName: string;
  initials: string;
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
  photoUrl?: string;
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
  dptCount: number;
  createdAt: string;
  scheduledOpenAt?: string;
  scheduledOpenAtInput?: string;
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
  role: StaffRole;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type DptVoter = {
  id: string;
  electionId: string;
  nim: string;
  fullName: string;
  faculty: string | null;
  studyProgram: string | null;
  gender: DptGender | null;
  cohortYear: number | null;
  emailNormalized: string | null;
  votedAt: string | null;
  source: DptSource;
  addedBy: string | null;
  addedAt: string;
  notes: string | null;
  voterStatus: VoterStatus;
};

export type DptImportRowInput = {
  nim: string;
  full_name: string;
  faculty?: string | null;
  study_program?: string | null;
  gender?: DptGender | null;
  cohort_year?: number | null;
};

export type DptVoterInput = {
  nim: string;
  fullName: string;
  faculty?: string | null;
  studyProgram?: string | null;
  gender?: DptGender | null;
  cohortYear?: number | null;
  notes?: string | null;
};

export type DptVoterUpdateInput = {
  fullName: string;
  faculty?: string | null;
  studyProgram?: string | null;
  gender?: DptGender | null;
  cohortYear?: number | null;
  notes?: string | null;
  reason?: string | null;
};

export type CohortTurnout = {
  cohortYear: number | null;
  totalDpt: number;
  votedCount: number;
  turnoutPercent: number;
};

export type FacultyTurnout = {
  faculty: string;
  totalDpt: number;
  votedCount: number;
  turnoutPercent: number;
};

export type StudyProgramTurnout = {
  studyProgram: string;
  faculty: string;
  totalDpt: number;
  votedCount: number;
  turnoutPercent: number;
};

export type ParticipationStats = {
  totalDpt: number;
  votedCount: number;
  unvotedCount: number;
  turnoutPercent: number;
  importCount: number;
  validatorAddedCount: number;
  adminAddedCount: number;
  byCohort: CohortTurnout[];
  byFaculty: FacultyTurnout[];
  byStudyProgram: StudyProgramTurnout[];
};

export type PositionResult = {
  positionId: string;
  positionName: string;
  displayOrder: number;
  totalVotes: number;
  candidates: Array<{
    candidateId: string;
    candidateNumber: number | null;
    candidateName: string;
    votes: number;
  }>;
};

export type AuditEntry = {
  id: string;
  rawAction: string;
  action: string;
  actor: string;
  actorRole: "ADMIN" | "VALIDATOR" | "SYSTEM";
  target: string;
  reason?: string | null;
  electionId?: string;
  periodFallback?: string;
  isGlobal?: boolean;
  createdAt: string;
};
