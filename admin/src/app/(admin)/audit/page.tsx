import { Info } from "lucide-react";
import { getAudits, getElections } from "@/lib/data/mock-repository";
import { Banner, PageHeading } from "@/components/ui";
import { AuditTable } from "@/components/domain/audit-table";

export default function AuditPage() {
  const audits = getAudits();
  const electionNames: Record<string, string> = {};
  for (const election of getElections()) {
    electionNames[election.id] = election.name;
  }

  return (
    <>
      <PageHeading
        eyebrow="Transparansi"
        title="Audit Log"
        description="Riwayat tindakan administratif penting pada panel SORA KMK."
      />
      <Banner tone="info" icon={<Info size={16} />}>
        Audit log tidak mencatat token, kredensial, pilihan kandidat individual,
        atau pasangan identitas pemilih dengan surat suara.
      </Banner>
      <AuditTable audits={audits} electionNames={electionNames} />
    </>
  );
}
