import Link from "next/link";
import { Info, Plus, Search } from "lucide-react";
import { getStaff } from "@/lib/data/mock-repository";
import { toggleStaffAction } from "@/lib/actions";
import { routes } from "@/lib/routes";
import { Badge, Button, PageHeading, Select, Table } from "@/components/ui";

export default function ValidatorPage() {
  const staff = getStaff().filter((member) => member.role === "VALIDATOR");
  return <><PageHeading eyebrow="AKSES STAF" title="Validator" description="Kelola email Validator yang boleh melakukan verifikasi." actions={<Link href={routes.validator.baru}><Button><Plus size={18} /> Tambah Validator</Button></Link>} /><div className="banner banner-info"><Info size={18} /> Menambahkan email ke allowlist tidak membuat akun Auth otomatis.</div><div className="filter-row"><label className="field search"><span className="field-label">Cari Validator</span><div style={{ position: "relative" }}><Search size={16} style={{ position: "absolute", left: 12, top: 16, color: "var(--muted)" }} /><input className="input" style={{ paddingLeft: 38 }} placeholder="Email Validator" /></div></label><Select label="Status"><option>Semua status</option><option>Aktif</option><option>Nonaktif</option></Select></div><Table><thead><tr><th>Email</th><th>Role</th><th>Akses</th></tr></thead><tbody>{staff.map((member) => <tr key={member.id}><td>{member.email}</td><td>VALIDATOR</td><td><form action={toggleStaffAction.bind(null, member.id)}><button className="button button-ghost" type="submit"><Badge status={member.isActive ? "OPEN" : "DRAFT"}>{member.isActive ? "Aktif" : "Nonaktif"}</Badge></button></form></td></tr>)}</tbody></Table><div className="pagination"><span>Menampilkan {staff.length} Validator</span><span>Halaman 1</span></div></>;
}
