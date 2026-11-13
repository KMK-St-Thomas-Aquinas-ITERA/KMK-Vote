import Link from "next/link";
import { notFound } from "next/navigation";
import { createPositionAction } from "@/lib/actions";
import { getElection } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Button, Card, Input, PageHeading } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";

export default async function NewPositionPage({ params }: { params: Promise<{ periodeId: string }> }) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  if (election.status !== "DRAFT") return <RouteStateNotice title="Konfigurasi dibekukan" description="Jabatan hanya dapat ditambahkan saat DRAFT." backHref={routes.periode.jabatan(election.id)} />;
  return <><PageHeading eyebrow="JABATAN BARU" title="Tambah jabatan" description="Gunakan nama bebas sesuai kebutuhan pemilu." /><Card><form action={createPositionAction.bind(null, election.id)} className="form-grid"><Input name="name" label="Nama jabatan" placeholder="Contoh: Ketua Umum" required /><div className="form-actions"><Link href={routes.periode.jabatan(election.id)}><Button type="button" variant="secondary">Batal</Button></Link><Button>Simpan jabatan</Button></div></form></Card></>;
}
