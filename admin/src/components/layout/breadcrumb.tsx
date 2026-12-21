import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Breadcrumb({
  items,
}: {
  items: Array<{ label: string; href?: string }>;
}) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <span className="breadcrumb-item" key={`${item.label}-${index}`}>
            {index > 0 && (
              <ChevronRight
                size={14}
                className="breadcrumb-separator"
                aria-hidden="true"
              />
            )}
            {item.href && !isLast ? (
              <Link href={item.href}>{item.label}</Link>
            ) : (
              <strong aria-current={isLast ? "page" : undefined}>
                {item.label}
              </strong>
            )}
          </span>
        );
      })}
    </nav>
  );
}
