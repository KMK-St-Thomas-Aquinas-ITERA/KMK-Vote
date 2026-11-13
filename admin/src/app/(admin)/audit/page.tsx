import { Search } from "lucide-react";
import { getAudits } from "@/lib/data/mock-repository";
import { Badge, PageHeading, Select, Table } from "@/components/ui";

export default function AuditPage() {
  const audits = getAudits();
  return <><PageHeading eyebrow="TRANSPARANSI" title="Audit Log" description="Riwayat tindakan administratif penting pada panel SORA." /><div className="filter-row"><label className="field search"><span className="field-label">Cari audit</span><div style={{ position: "relative" }}><Search size={16} style={{ position: "absolute", left: 12, top: 16, color: "var(--muted)" }} /><input className="input" style={{ paddingLeft: 38 }} placeholder="Aksi atau target" /></div></label><Select label="Aktor"><option>Semua aktor</option><option>Admin Demo</option></Select><Select label="Jenis aksi"><option>Semua aksi</option><option>Lifecycle</option><option>Konfigurasi</option></Select></div><Table><thead><tr><th>Waktu</th><th>Aksi</th><th>Aktor</th><th>Target</th><th>Periode</th></tr></thead><tbody>{audits.map((audit) => <tr key={audit.id}><td>{audit.createdAt}</td><td><Badge status="OPEN">{audit.action}</Badge></td><td>{audit.actor}</td><td>{audit.target}</td><td>{audit.electionId ?? "Global"}</td></tr>)}</tbody></Table><div className="pagination"><span>{audits.length} entri audit</span><span>Halaman 1</span></div></>;
}
