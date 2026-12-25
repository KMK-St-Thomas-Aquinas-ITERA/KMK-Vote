import { notFound } from "next/navigation";
import { getElection, getElectionDpt } from "@/lib/data/admin-repository";
import { DptManager } from "@/components/domain/dpt-manager";

export default async function DptPage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const election = await getElection(periodeId);
  if (!election) notFound();

  const voters = await getElectionDpt(election.id);

  return (
    <DptManager
      electionId={election.id}
      electionStatus={election.status}
      electionName={election.name}
      voters={voters}
    />
  );
}
