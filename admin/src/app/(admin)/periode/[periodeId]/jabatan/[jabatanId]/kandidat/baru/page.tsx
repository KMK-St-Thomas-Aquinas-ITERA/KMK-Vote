import Link from "next/link";
import { notFound } from "next/navigation";
import { createCandidateAction } from "@/lib/actions";
import { getElection } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Button, Card, Input, PageHeading, Textarea } from "@/components/ui";
import { RouteStateNotice } from "@/components/domain/route-state-notice";

export default async function NewCandidatePage({ params }: { params: Promise<{ periodeId: string; jabatanId: string }> }) {
  const { periodeId, jabatanId } = await params;
  const election = getElection(periodeId);
  const position = election?.positions.find((item) => item.id === jabatanId);
  if (!election || !position) notFound();
  if (election.status !== "DRAFT") return <RouteStateNotice title="Konfigurasi dibekukan" description="Kandidat hanya dapat ditambahkan saat DRAFT." backHref={routes.periode.jabatan(election.id)} />;
  return <><PageHeading eyebrow={`KANDIDAT / ${position.name}`} title="Tambah kandidat" description="Foto uploader akan terhubung ke Supabase Storage pada fase backend." /><Card><form action={createCandidateAction.bind(null, election.id, position.id)} className="form-grid"><Input name="name" label="Nama kandidat" required /><Input name="number" label="Nomor urut (opsional)" type="number" min="1" /><Textarea name="profile" label="Profil singkat" /><Textarea name="vision" label="Visi" /><Textarea name="mission" label="Misi" /><Textarea name="workProgram" label="Program kerja" /><div className="banner banner-info">Photo uploader (tampilan saja) — TODO(confirm-with-backend).</div><div className="form-actions"><Link href={routes.periode.jabatan(election.id)}><Button type="button" variant="secondary">Batal</Button></Link><Button>Simpan kandidat</Button></div></form></Card></>;
}
