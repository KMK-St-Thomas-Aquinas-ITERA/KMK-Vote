import { Info } from "lucide-react";
import { routes } from "@/lib/routes";
import { ButtonLink, EmptyState } from "@/components/ui";

export function RouteStateNotice({
  title,
  description,
  backHref = routes.periode.list,
  backLabel = "Kembali",
}: {
  title: string;
  description: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <EmptyState
      icon={<Info size={22} aria-hidden="true" />}
      title={title}
      description={description}
      action={
        <ButtonLink href={backHref} variant="secondary">
          {backLabel}
        </ButtonLink>
      }
    />
  );
}
