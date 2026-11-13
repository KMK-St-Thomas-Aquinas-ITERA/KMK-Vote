import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { routes } from "@/lib/routes";
import { Button } from "@/components/ui";

export default function AccessDeniedPage() {
  return <div className="minimal-page"><div className="error-box"><ShieldCheck size={48} color="var(--danger)" /><h1>Akses ditolak</h1><p className="muted">Akun demo ini belum memiliki izin Admin/Main.</p><Link href={routes.login}><Button variant="secondary">Kembali ke login</Button></Link></div></div>;
}
