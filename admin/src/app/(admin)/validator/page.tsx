import { Info, Plus } from "lucide-react";
import { getStaff } from "@/lib/data/admin-repository";
import { routes } from "@/lib/routes";
import { Banner, ButtonLink, PageHeading } from "@/components/ui";
import { ValidatorTable } from "@/components/domain/validator-table";

export default async function ValidatorPage() {
  const staff = await getStaff();

  return (
    <>
      <PageHeading
        eyebrow="Akses staf"
        title="Staf & Validator"
        description="Kelola allowlist email ADMIN dan VALIDATOR (panitia monitoring DPT & penambahan DPT susulan)."
        actions={
          <ButtonLink href={routes.validator.baru}>
            <Plus size={16} aria-hidden="true" />
            <span>Tambah Staf</span>
          </ButtonLink>
        }
      />
      <Banner tone="info" icon={<Info size={16} />}>
        Menambahkan email ke allowlist tidak membuat akun Supabase Auth secara
        otomatis. Pengguna tetap harus login dengan Google menggunakan email
        yang sesuai. Admin aktif terakhir dilindungi agar tidak dapat
        dinonaktifkan.
      </Banner>
      <ValidatorTable staff={staff} />
    </>
  );
}
