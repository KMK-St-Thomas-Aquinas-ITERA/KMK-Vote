import Link from "next/link";
import { notFound } from "next/navigation";
import { updateElectionAction } from "@/lib/actions";
import { getElection } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Button, Card, Input, PageHeading } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";

export default async function EditPeriodPage({ params }: { params: Promise<{ periodeId: string }> }) {
  const { periodeId } = await params;
  const election = getElection(periodeId);
  if (!election) notFound();
  if (election.status !== "DRAFT") return <RouteStateNotice title="Konfigurasi dibekukan" description="Informasi periode hanya dapat diubah saat DRAFT." backHref={routes.periode.detail(election.id)} />;
  return <><PageHeading eyebrow="UBAH PERIODE" title="Informasi periode" /><Card><form action={updateElectionAction.bind(null, election.id)} className="form-grid"><Input name="name" label="Nama periode" defaultValue={election.name} required /><Input name="academicYear" label="Tahun akademik" defaultValue={election.academicYear} required /><div className="form-actions"><Link href={routes.periode.detail(election.id)}><Button type="button" variant="secondary">Batal</Button></Link><Button>Simpan perubahan</Button></div></form></Card></>;
}
