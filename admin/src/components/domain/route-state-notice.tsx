import Link from "next/link";
import { routes } from "@/lib/routes";
import { Button, Card } from "@/components/ui";

export function RouteStateNotice({ title, description, backHref = routes.periode.list }: { title: string; description: string; backHref?: string }) {
  return <Card><div className="empty-state"><h2>{title}</h2><p className="muted">{description}</p><Link href={backHref}><Button variant="secondary">Kembali</Button></Link></div></Card>;
}
