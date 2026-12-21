import { Info, Plus } from "lucide-react";
import { getStaff } from "@/lib/data/mock-repository";
import { routes } from "@/lib/routes";
import { Banner, ButtonLink, PageHeading } from "@/components/ui";
import { ValidatorTable } from "@/components/domain/validator-table";

export default function ValidatorPage() {
  const staff = getStaff().filter((member) => member.role === "VALIDATOR");

  return (
    <>
      <PageHeading
        eyebrow="Akses staf"
        title="Validator"
        description="Kelola daftar email Validator yang diizinkan memverifikasi partisipan pada aplikasi Validating."
        actions={
          <ButtonLink href={routes.validator.baru}>
            <Plus size={16} aria-hidden="true" />
            <span>Tambah Validator</span>
          </ButtonLink>
        }
      />
      <Banner tone="info" icon={<Info size={16} />}>
        Menambahkan email ke allowlist tidak membuat akun Supabase Auth secara
        otomatis. Pengguna tetap harus login dengan email yang sesuai.
      </Banner>
      <ValidatorTable staff={staff} />
    </>
  );
}
