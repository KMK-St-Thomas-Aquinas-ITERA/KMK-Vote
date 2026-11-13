import Link from "next/link";
import { notFound } from "next/navigation";
import { getElection } from "@/lib/data/mock-repository";
import { updatePositionAction } from "@/lib/actions";
import { routes } from "@/lib/routes";
import { Button, Card, Input, PageHeading } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";

export default async function EditPositionPage({ params }: { params: Promise<{ periodeId: string; jabatanId: string }> }) {
  const { periodeId, jabatanId } = await params;
  const election = getElection(periodeId);
  const position = election?.positions.find((item) => item.id === jabatanId);
  if (!election || !position) notFound();
  if (election.status !== "DRAFT") return <RouteStateNotice title="Konfigurasi dibekukan" description="Jabatan hanya dapat diubah saat DRAFT." backHref={routes.periode.jabatan(election.id)} />;
  return <><PageHeading eyebrow="UBAH JABATAN" title={position.name} /><Card><form className="form-grid" action={updatePositionAction.bind(null, election.id, position.id)}><Input name="name" label="Nama jabatan" defaultValue={position.name} required /><div className="form-actions"><Link href={routes.periode.jabatan(election.id)}><Button type="button" variant="secondary">Batal</Button></Link><Button type="submit">Simpan perubahan</Button></div></form></Card></>;
}
