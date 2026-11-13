import Link from "next/link";
import { GripVertical, Plus, Trash2, UserRound } from "lucide-react";
import { notFound } from "next/navigation";
import { deletePositionAction } from "@/lib/actions";
import { getElection } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Badge, Button, Card, Banner, PageHeading } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";

export default async function PositionsPage({ params }: { params: Promise<{ periodeId: string }> }) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  const editable = election.status === "DRAFT";
  return <><PageHeading eyebrow="KONFIGURASI" title="Jabatan & kandidat" description="Atur posisi dan kandidat yang wajib dipilih pada periode ini." actions={editable ? <Link href={routes.periode.jabatanBaru(election.id)}><Button><Plus size={18} /> Tambah jabatan</Button></Link> : undefined} />{!editable && <Banner>Konfigurasi dibekukan karena periode sudah {election.status}. Data ditampilkan sebagai baca saja.</Banner>}{election.positions.length === 0 ? <RouteStateNotice title="Belum ada jabatan" description="Tambahkan minimal satu jabatan agar periode dapat dibuka." backHref={routes.periode.jabatanBaru(election.id)} /> : election.positions.map((position) => <Card className="position-card" key={position.id}><div className="position-head"><GripVertical size={20} color="var(--muted)" /><div><h3>{position.name}</h3><small>{position.candidates.length} kandidat terdaftar</small></div>{editable && <><Link href={routes.periode.jabatanUbah(election.id, position.id)}><Button variant="ghost">Ubah</Button></Link><form action={deletePositionAction.bind(null, election.id, position.id)}><button className="icon-button" aria-label={`Hapus ${position.name}`}><Trash2 size={18} color="var(--danger)" /></button></form></>}<Link href={routes.periode.kandidatBaru(election.id, position.id)}><Button variant="secondary"><Plus size={16} /> Kandidat</Button></Link></div><div className="candidate-grid">{position.candidates.map((candidate) => <div className="candidate-card" key={candidate.id}><div className="candidate-photo"><UserRound size={24} /></div><div><h4>{candidate.name}</h4><p className="muted">{candidate.number ? `Nomor urut ${candidate.number}` : "Tanpa nomor urut"}</p><p className="muted">{candidate.profile}</p>{editable && <Link href={routes.periode.kandidatUbah(election.id, position.id, candidate.id)}><Button variant="ghost">Ubah kandidat</Button></Link>}</div><Badge status={candidate.isActive ? "OPEN" : "DRAFT"}>{candidate.isActive ? "Aktif" : "Nonaktif"}</Badge></div>)}</div></Card>)}</>;
}
