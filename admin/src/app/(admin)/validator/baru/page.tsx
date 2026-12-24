import { routes } from "@/lib/routes";
import { Card, PageHeading } from "@/components/ui";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { ValidatorForm } from "@/components/domain/validator-form";

export default function NewValidatorPage() {
  return (
    <>
      <Breadcrumb
        items={[
          { label: "Staf & Validator", href: routes.validator.list },
          { label: "Tambah Staf" },
        ]}
      />
      <PageHeading
        eyebrow="Akses staf"
        title="Tambah Staf / Validator"
        description="Daftarkan email yang diizinkan mengakses panel Admin atau aplikasi Validator (monitoring & DPT susulan)."
      />
      <Card>
        <ValidatorForm />
      </Card>
    </>
  );
}
