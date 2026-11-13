import Link from "next/link";
import { Check, CircleAlert, Pencil, Settings2 } from "lucide-react";
import { getElection } from "@/lib/data/mock-repository";
import { canOpenElection } from "@/lib/domain/lifecycle";
import { routes } from "@/lib/routes";
import { notFound } from "next/navigation";
import { Banner, Button, Card } from "@/components/ui";

export default async function PeriodDetailPage({ params }: { params: Promise<{ periodeId: string }> }) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  const checks = election.status === "DRAFT" ? canOpenElection(election, []) : [];
  return <div className="grid-2"><Card><h2>Ringkasan periode</h2><p className="muted">{election.name} menggunakan struktur data yang sama berdasarkan election ID <code>{election.id}</code>.</p>{election.status === "DRAFT" && <Link href={routes.periode.ubah(election.id)}><Button variant="secondary"><Pencil size={16} /> Ubah informasi</Button></Link>}</Card><Card><h2>Kesiapan membuka pemilu</h2>{election.status !== "DRAFT" ? <Banner tone="success"><Check size={16} /> Konfigurasi sudah dibekukan pada status {election.status}.</Banner> : <div className="checklist">{checks.length === 0 ? <p className="check-ok"><Check size={16} /> Semua pemeriksaan pembukaan lulus.</p> : checks.map((check) => <p className="check-warn" key={check}><CircleAlert size={16} /> {check}</p>)}<p className="muted"><Settings2 size={16} /> Jabatan aktif: {election.positions.filter((position) => position.isActive).length}</p></div>}</Card></div>;
}
