import { Info } from "lucide-react";
import { getAudits, getElections } from "@/lib/data/admin-repository";
import { Banner, PageHeading } from "@/components/ui";
import { AuditTable } from "@/components/domain/audit-table";

export default async function AuditPage() {
  const [audits, elections] = await Promise.all([getAudits(), getElections()]);
  const electionNames: Record<string, string> = {};
  for (const election of elections) {
    electionNames[election.id] = election.name;
  }

  return (
    <>
      <PageHeading
        eyebrow="Transparansi"
        title="Audit Log"
        description="Riwayat tindakan sensitif panel Admin dan Validator (termasuk impor DPT, DPT susulan, lifecycle periode, perubahan staf, dan ekspor CSV)."
      />
      <Banner tone="info" icon={<Info size={16} />}>
        Audit log bersifat append-only dan tidak pernah mencatat token,
        kredensial, ballot_id, pilihan kandidat individual, atau pasangan
        identitas pemilih dengan surat suara.
      </Banner>
      <AuditTable audits={audits} electionNames={electionNames} />
    </>
  );
}
