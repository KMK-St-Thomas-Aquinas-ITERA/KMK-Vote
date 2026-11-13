import Link from "next/link";
import { createElectionAction } from "@/lib/actions";
import { routes } from "@/lib/routes";
import { Button, Card, PageHeading, Input } from "@/components/ui";

export default function NewPeriodPage() {
  return <><PageHeading eyebrow="PERIODE BARU" title="Buat periode pemilu" description="Periode baru akan disimpan sebagai DRAFT." /><Card><form action={createElectionAction} className="form-grid"><Input name="name" label="Nama periode" placeholder="Contoh: Pemilu KMK 2026/2027" required /><Input name="academicYear" label="Tahun akademik" placeholder="2026/2027" required /><div className="form-actions"><Link href={routes.periode.list}><Button type="button" variant="secondary">Batal</Button></Link><Button type="submit">Simpan sebagai DRAFT</Button></div></form></Card></>;
}
