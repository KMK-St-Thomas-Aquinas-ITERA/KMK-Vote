import { routes } from "@/lib/routes";
import { Card, PageHeading } from "@/components/ui";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { ValidatorForm } from "@/components/domain/validator-form";

export default function NewValidatorPage() {
  return (
    <>
      <Breadcrumb
        items={[
          { label: "Validator", href: routes.validator.list },
          { label: "Tambah Validator" },
        ]}
      />
      <PageHeading
        eyebrow="Akses staf"
        title="Tambah Validator"
        description="Masukkan email yang akan diizinkan mengakses aplikasi Validating."
      />
      <Card>
        <ValidatorForm />
      </Card>
    </>
  );
}
