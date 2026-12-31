import { connection } from "next/server";
import { getCurrentAcademicStartYear } from "@/lib/domain/academic-year";
import { routes } from "@/lib/routes";
import { Card, PageHeading } from "@/components/ui";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { PeriodForm } from "@/components/domain/period-form";

export default async function NewPeriodPage() {
  await connection();
  const startYear = getCurrentAcademicStartYear();

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Periode", href: routes.periode.list },
          { label: "Buat periode" },
        ]}
      />
      <PageHeading
        eyebrow="Periode baru"
        title="Buat periode pemilu"
        description="Periode baru disimpan sebagai DRAFT. Setiap periode menggunakan struktur tabel yang sama berdasarkan election_id."
      />
      <Card>
        <PeriodForm
          mode="create"
          startYear={startYear}
          cancelHref={routes.periode.list}
        />
      </Card>
    </>
  );
}
