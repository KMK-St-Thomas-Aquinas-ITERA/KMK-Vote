"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Spinner } from "@/components/ui";

function MasukRedirectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const query = searchParams.toString();
    router.replace(query ? `/?${query}` : "/");
  }, [router, searchParams]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas">
      <Spinner />
    </div>
  );
}

/** Halaman login kini langsung berada di `/sora/`; `/sora/masuk/` dipertahankan sebagai redirect halus. */
export default function MasukPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-canvas">
          <Spinner />
        </div>
      }
    >
      <MasukRedirectContent />
    </Suspense>
  );
}
