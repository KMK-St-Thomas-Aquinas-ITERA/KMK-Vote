import Link from "next/link";
import { notFound } from "next/navigation";
import { updateCandidateAction } from "@/lib/actions";
import { getElection } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Button, Card, Input, PageHeading, Textarea } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";

export default async function EditCandidatePage({ params }: { params: Promise<{ periodeId: string; jabatanId: string; kandidatId: string }> }) {
  const { periodeId, jabatanId, kandidatId } = await params;
  const election = getElection(periodeId);
  const position = election?.positions.find((item) => item.id === jabatanId);
  const candidate = position?.candidates.find((item) => item.id === kandidatId);
  if (!election || !position || !candidate) notFound();
  if (election.status !== "DRAFT") return <RouteStateNotice title="Konfigurasi dibekukan" description="Kandidat hanya dapat diubah saat DRAFT." backHref={routes.periode.jabatan(election.id)} />;
  return <><PageHeading eyebrow={`KANDIDAT / ${position.name}`} title="Ubah kandidat" /><Card><form action={updateCandidateAction.bind(null, election.id, position.id, candidate.id)} className="form-grid"><Input name="name" label="Nama kandidat" defaultValue={candidate.name} required /><Input name="number" label="Nomor urut (opsional)" type="number" defaultValue={candidate.number} /><Textarea name="profile" label="Profil singkat" defaultValue={candidate.profile} /><Textarea name="vision" label="Visi" defaultValue={candidate.vision} /><Textarea name="mission" label="Misi" defaultValue={candidate.mission} /><Textarea name="workProgram" label="Program kerja" defaultValue={candidate.workProgram} /><div className="form-actions"><Link href={routes.periode.jabatan(election.id)}><Button type="button" variant="secondary">Batal</Button></Link><Button>Simpan perubahan</Button></div></form></Card></>;
}
