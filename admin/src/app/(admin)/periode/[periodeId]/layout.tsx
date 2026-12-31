import { notFound } from "next/navigation";
import {
  getActiveOpenElection,
  getElection,
} from "@/lib/data/admin-repository";
import { getReadinessChecks } from "@/lib/domain/lifecycle";
import { PeriodHeader } from "@/components/domain/period-header";

export default async function PeriodLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ periodeId: string }>;
}>) {
  const { periodeId } = await params;
  const [election, activeOpen] = await Promise.all([
    getElection(periodeId),
    getActiveOpenElection(),
  ]);
  if (!election) notFound();

  const openBlockingChecks =
    election.status === "DRAFT"
      ? getReadinessChecks(election, activeOpen ? [activeOpen] : []).filter(
          (check) => !check.passed,
        )
      : [];

  return (
    <>
      <PeriodHeader
        election={election}
        openBlockingChecks={openBlockingChecks}
      />
      {children}
    </>
  );
}
