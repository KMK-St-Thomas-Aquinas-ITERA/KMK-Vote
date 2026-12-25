import { notFound } from "next/navigation";
import { getElection } from "@/lib/data/admin-repository";
import { PeriodHeader } from "@/components/domain/period-header";

export default async function PeriodLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ periodeId: string }>;
}>) {
  const { periodeId } = await params;
  const election = await getElection(periodeId);
  if (!election) notFound();
  return (
    <>
      <PeriodHeader election={election} />
      {children}
    </>
  );
}
