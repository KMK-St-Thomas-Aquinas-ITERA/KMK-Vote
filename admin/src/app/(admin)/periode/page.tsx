import Link from "next/link";
import { Plus, Search, ArrowUpRight, LockKeyhole } from "lucide-react";
import { getElections } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Badge, Button, PageHeading, Select, Table } from "@/components/ui";

export default function PeriodePage() {
  const elections = getElections();
  return <><PageHeading eyebrow="MANAJEMEN PERIODE" title="Daftar periode" description="Kelola seluruh periode pemilu SORA KMK." actions={<Link href={routes.periode.baru}><Button><Plus size={18} /> Buat periode</Button></Link>} /><div className="filter-row"><label className="field search"><span className="field-label">Cari periode</span><div style={{ position: "relative" }}><Search size={16} style={{ position: "absolute", left: 12, top: 16, color: "var(--muted)" }} /><input className="input" style={{ paddingLeft: 38 }} placeholder="Nama atau tahun akademik" /></div></label><Select label="Status"><option>Semua status</option><option>DRAFT</option><option>OPEN</option><option>CLOSED</option><option>LOCKED</option></Select></div><Table><thead><tr><th>Periode</th><th>Status</th><th>Tahun</th><th>Dibuat</th><th>Aksi</th></tr></thead><tbody>{elections.map((election) => <tr key={election.id}><td><strong>{election.name}</strong><br /><span className="muted">{election.positions.length} jabatan</span></td><td><Badge status={election.status}>{election.status === "LOCKED" && <LockKeyhole size={12} />} {election.status}</Badge></td><td>{election.academicYear}</td><td>{election.createdAt}</td><td><Link href={routes.periode.detail(election.id)}><Button variant="ghost">{election.status === "LOCKED" ? "Arsip" : "Lihat"} <ArrowUpRight size={16} /></Button></Link></td></tr>)}</tbody></Table><div className="pagination"><span>Menampilkan {elections.length} periode</span><span>Halaman 1</span></div></>;
}
