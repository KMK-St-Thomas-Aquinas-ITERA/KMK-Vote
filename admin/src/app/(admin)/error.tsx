"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui";
import Link from "next/link";
import { routes } from "@/lib/routes";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <div className="error-box"><p className="eyebrow">Terjadi kesalahan</p><h1>Halaman belum dapat dimuat</h1><p className="muted">{error.message}</p><div className="heading-actions"><Button onClick={reset}>Coba lagi</Button><Link href={routes.dashboard}><Button variant="secondary">Dashboard</Button></Link></div></div>;
}
