"use client";

import { useSearchParams } from "next/navigation";

export function DeniedEmailNotice() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email")?.trim();
  if (!email) return null;

  return (
    <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>
      Email terdeteksi: <code className="code-pill">{email}</code>
    </p>
  );
}
