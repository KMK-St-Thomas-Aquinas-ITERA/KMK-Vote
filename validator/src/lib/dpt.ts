import { createClient } from "@/utils/supabase/server";

export type ElectionStatus = "DRAFT" | "OPEN" | "CLOSED" | "LOCKED";
export type DptSource = "IMPORT" | "VALIDATOR_ADDED" | "ADMIN_ADDED";

export type ElectionRecord = {
  id: string;
  name: string;
  period_key: string;
  status: ElectionStatus;
};

export type DptRecord = {
  id: string;
  election_id: string;
  nim: string;
  full_name: string;
  faculty: string | null;
  study_program: string | null;
  gender: "L" | "P" | null;
  cohort_year: number | null;
  voted_at: string | null;
  source: DptSource;
  added_at: string;
  notes: string | null;
};

export type ParticipationStats = {
  election_id: string;
  election_name: string;
  period_key: string;
  election_status: ElectionStatus;
  total_dpt: number;
  voted_count: number;
  unvoted_count: number;
  turnout_percent: number;
  import_count: number;
  validator_added_count: number;
  admin_added_count: number;
};

export async function getElections(): Promise<ElectionRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("elections")
    .select("id, name, period_key, status")
    .order("created_at", { ascending: false });

  if (error) throw new Error("Daftar periode gagal dimuat.");
  return (data ?? []) as ElectionRecord[];
}

export async function getDptRecords(electionId: string): Promise<DptRecord[]> {
  const supabase = await createClient();
  const batchSize = 500;
  const records: DptRecord[] = [];

  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await supabase
      .from("election_dpt")
      .select(
        "id, election_id, nim, full_name, faculty, study_program, gender, cohort_year, voted_at, source, added_at, notes"
      )
      .eq("election_id", electionId)
      .order("nim", { ascending: true })
      .range(offset, offset + batchSize - 1);

    if (error) throw new Error("Daftar DPT gagal dimuat.");

    const batch = (data ?? []) as DptRecord[];
    records.push(...batch);
    if (batch.length < batchSize) return records;
  }
}

export async function getParticipationStats(
  electionId: string
): Promise<ParticipationStats> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "get_election_participation_stats",
    { p_election_id: electionId }
  );

  if (error) throw new Error("Statistik partisipasi gagal dimuat.");
  return data as ParticipationStats;
}
