import Link from "next/link";
import { createStaffAction } from "@/lib/actions";
import { routes } from "@/lib/routes";
import { Button, Card, Input, PageHeading } from "@/components/ui";

export default function NewValidatorPage() {
  return <><PageHeading eyebrow="AKSES STAF" title="Tambah Validator" description="Masukkan email yang akan diizinkan mengakses aplikasi Validating." /><Card><form action={createStaffAction} className="form-grid"><Input name="email" label="Email Validator" type="email" placeholder="nama@contoh.com" required /><div className="form-actions"><Link href={routes.validator.list}><Button type="button" variant="secondary">Batal</Button></Link><Button>Simpan Validator</Button></div></form></Card></>;
}
