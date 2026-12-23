export type ElectionStatus = "DRAFT" | "OPEN" | "CLOSED" | "LOCKED";

// Status tampilan diturunkan dari data partisipasi (PRD VOT-FR-03)
export type VoterStatus = "PENDING" | "VALIDATED" | "VOTED";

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
  name: string;
  email: string;
  nim: string;
  status: VoterStatus;
  validatedAt: string | null;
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
};
