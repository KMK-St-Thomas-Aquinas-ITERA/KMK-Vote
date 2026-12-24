export type ElectionStatus = "DRAFT" | "OPEN" | "CLOSED" | "LOCKED";

// Status tampilan diturunkan dari data DPT (PRD v2.0 VOT-FR-03)
export type VoterStatus = "BELUM_MEMILIH" | "VOTED";

export type DptSource = "IMPORT" | "VALIDATOR_ADDED" | "ADMIN_ADDED";

export type Election = {
  id: string;
  name: string;
  periodKey: string;
  status: ElectionStatus;
};

export type Session = {
  id: string;
  email: string;
  name: string;
};

export type Participant = {
  id: string;
  electionId: string;
  fullName: string;
  email: string;
  nim: string;
  faculty: string | null;
  studyProgram: string | null;
  gender: string | null;
  cohortYear: number | null;
  source: DptSource;
  status: VoterStatus;
  votedAt: string | null;
};

export type Candidate = {
  id: string;
  number: number | null;
  name: string;
  profile: string | null;
  photoUrl: string | null;
  vision: string | null;
  missions: string[];
  workProgram: string | null;
};

export type Position = {
  id: string;
  name: string;
  order: number;
  candidates: Candidate[];
};

/** positionId -> candidateId */
export type Selections = Record<string, string>;

export type VoterContext = {
  session: Session;
  election: Election | null;
  participant: Participant | null;
  inDpt: boolean;
  notInDptNim?: string | null;
  notInDptMessage?: string | null;
};
