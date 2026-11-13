import Link from "next/link";
import { ArrowUpRight, CalendarRange, ClipboardCheck, UserCheck, Vote } from "lucide-react";
import { getElection, getStats } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Badge, Button, Card, EmptyState, PageHeading } from "@/components/ui";

export default function DashboardPage() {
  const active = getElection("periode-open");
  const stats = active ? getStats(active.id) : undefined;
  return <><PageHeading eyebrow="DASHBOARD" title="Ringkasan administrasi" description="Pantau kesiapan dan partisipasi periode pemilu yang sedang aktif." />{active && stats ? <><Card className="active-banner"><div className="page-heading"><div><Badge status="OPEN">OPEN</Badge><h2 style={{ marginTop: 16 }}>{active.name}</h2><p className="muted">Periode sedang berlangsung. Konfigurasi telah dibekukan.</p></div><div className="heading-actions"><Vote size={40} color="var(--brand)" /><Link href={routes.periode.detail(active.id)}><Button variant="secondary">Buka periode <ArrowUpRight size={16} /></Button></Link></div></div></Card><div className="grid-3" style={{ marginTop: 24 }}><Stat label="Total partisipan" value={stats.totalParticipants} icon={<CalendarRange size={18} />} hint="Akun tercatat pada periode ini" /><Stat label="Menunggu validasi" value={stats.pending} icon={<UserCheck size={18} />} hint="Status PENDING" /><Stat label="Sudah tervalidasi" value={stats.validatedNotVoted} icon={<ClipboardCheck size={18} />} hint="Belum memberikan suara" /></div><Card style={{ marginTop: 24 } as React.CSSProperties}><h2>Ringkasan terkini</h2><p className="muted">Partisipan yang sudah memilih: <strong>{stats.voted}</strong>. Statistik lengkap memakai empat angka tanpa tally kandidat.</p></Card></> : <EmptyState title="Belum ada periode aktif" description="Buat periode baru untuk mulai menyiapkan pemilu." action={<Link href={routes.periode.baru}><Button>Buat periode</Button></Link>} />}</>;
}

function Stat({ label, value, icon, hint }: { label: string; value: number; icon: React.ReactNode; hint: string }) {
  return <Card className="stat-card"><header><span>{label}</span>{icon}</header><strong className="stat-value">{value}</strong><span className="stat-hint">{hint}</span></Card>;
}
