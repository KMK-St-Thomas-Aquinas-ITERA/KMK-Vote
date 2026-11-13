import { redirect, notFound } from "next/navigation";
import { LockKeyhole, Users, UserCheck, Vote, Clock3 } from "lucide-react";
import { getElection, getStats } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Card, PageHeading, Banner } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";

export default async function StatisticsPage({ params }: { params: Promise<{ periodeId: string }> }) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  if (election.status === "DRAFT") return <RouteStateNotice title="Periode belum dibuka" description="Statistik partisipasi tersedia setelah periode berstatus OPEN." />;
  if (election.status === "LOCKED") { redirect(routes.periode.arsip(election.id)); }
  const stats = getStats(election.id) ?? { totalParticipants: 0, pending: 0, validatedNotVoted: 0, voted: 0 };
  return <><PageHeading eyebrow="STATISTIK PARTISIPASI" title={`Statistik saat ${election.status}`} description="Empat angka administratif tanpa tally kandidat atau persentase turnout." /><Banner><LockKeyhole size={16} /> Hasil per kandidat terkunci sampai periode ditutup.</Banner><div className="grid-2"><Stat icon={<Users />} label="Total partisipan" value={stats.totalParticipants} /><Stat icon={<Clock3 />} label="PENDING" value={stats.pending} /><Stat icon={<UserCheck />} label="VALIDATED, belum memilih" value={stats.validatedNotVoted} /><Stat icon={<Vote />} label="VOTED" value={stats.voted} /></div><Card style={{ marginTop: 24 }}><h2>Hasil terkunci</h2><p className="muted">Tally kandidat dan pilihan individual tidak tersedia pada status OPEN.</p></Card></>;
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return <Card className="stat-card"><header><span>{label}</span>{icon}</header><strong className="stat-value">{value}</strong></Card>;
}
