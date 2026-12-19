export type ElectionStatus = "DRAFT" | "OPEN" | "CLOSED" | "LOCKED";

// Status tampilan diturunkan dari data partisipasi (PRD VOT-FR-03)
export type VoterStatus = "PENDING" | "VALIDATED" | "VOTED";

export type Election = {
  id: string;
  name: string;
  status: ElectionStatus;
  openedAt: string | null;
};

export type Session = {
  email: string;
  name: string;
};

export type Participant = {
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
  tagline: string;
  photoUrl: string | null;
  vision: string;
  missions: string[];
};

export type Position = {
  id: string;
  name: string;
  order: number;
  candidates: Candidate[];
};

/** positionId -> candidateId */
export type Selections = Record<string, string>;
