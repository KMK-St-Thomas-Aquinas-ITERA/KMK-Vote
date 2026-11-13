import Link from "next/link";
import { Button } from "@/components/ui";
import { routes } from "@/lib/routes";

export default function AdminNotFound() {
  return <div className="error-box"><p className="eyebrow">404</p><h1>Data tidak ditemukan</h1><p className="muted">Periode atau data yang diminta tidak tersedia.</p><Link href={routes.periode.list}><Button variant="secondary">Kembali ke periode</Button></Link></div>;
}
