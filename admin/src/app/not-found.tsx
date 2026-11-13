import Link from "next/link";
import { routes } from "@/lib/routes";
import { Button } from "@/components/ui";

export default function NotFound() {
  return <div className="minimal-page"><div className="error-box"><p className="eyebrow">404</p><h1>Halaman tidak ditemukan</h1><p className="muted">Alamat yang kamu buka tidak tersedia.</p><Link href={routes.dashboard}><Button>Kembali ke dashboard</Button></Link></div></div>;
}
