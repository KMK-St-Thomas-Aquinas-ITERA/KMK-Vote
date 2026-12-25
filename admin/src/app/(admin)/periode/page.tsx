import { Plus } from "lucide-react";
import { getElections } from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import { ButtonLink, PageHeading } from "@/components/ui";
import { PeriodeTable } from "@/components/domain/periode-table";

export default async function PeriodePage() {
  const elections = await getElections();

  return (
    <>
      <PageHeading
        eyebrow="Manajemen periode"
        title="Daftar periode"
        description="Kelola seluruh periode pemilu SORA KMK. Maksimal satu periode dapat berstatus OPEN pada satu waktu."
        actions={
          <ButtonLink href={routes.periode.baru}>
            <Plus size={16} aria-hidden="true" />
            <span>Buat periode</span>
          </ButtonLink>
        }
      />
      <PeriodeTable elections={elections} />
    </>
  );
}
