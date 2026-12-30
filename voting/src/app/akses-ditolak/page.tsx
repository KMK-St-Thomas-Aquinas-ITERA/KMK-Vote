"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AccessDeniedView, type AccessDeniedReason } from "@/components/access-denied-view";
import { AppShell } from "@/components/app-shell";
import { Banner, Button, Spinner } from "@/components/ui";
import { useVoter } from "@/lib/voting/use-voter";

// Parameter URL bisa diisi siapa saja; tampilkan hanya bila berbentuk email valid.
const EMAIL_SHAPE = /^[^\s@<>]{1,64}@[a-z0-9.-]{1,100}$/i;

function parseReason(raw: string | null): AccessDeniedReason {
  if (raw === "oauth_failed") return "oauth_failed";
  if (raw === "not_in_dpt") return "not_in_dpt";
  return "invalid_email";
}

function NotInDptDeniedContent() {
  const router = useRouter();
  const { data, error, reloading, reload, logout } = useVoter();
  const election = data?.election ?? null;
  const participant = data?.participant ?? null;
  const shouldLeave =
    Boolean(data) &&
    (!election || election.status !== "OPEN" || Boolean(data?.inDpt && participant));

  useEffect(() => {
    if (!data) return;
    if (!election || election.status !== "OPEN") {
      router.replace("/");
      return;
    }
    if (data.inDpt && participant) {
      router.replace(participant.status === "VOTED" ? "/selesai" : "/surat-suara");
    }
  }, [data, election, participant, router]);

  if (error) {
    return (
      <AppShell>
        <Banner tone="error">{error}</Banner>
        <Button variant="secondary" onClick={reload} loading={reloading}>
          Coba lagi
        </Button>
      </AppShell>
    );
  }

  if (!data || shouldLeave) {
    return (
      <AppShell>
        <Spinner label="Memeriksa daftar pemilih" />
      </AppShell>
    );
  }

  return (
    <AccessDeniedView
      reason="not_in_dpt"
      email={data.session.email}
      nim={data.notInDptNim ?? null}
      dptMessage={data.notInDptMessage ?? null}
      reloading={reloading}
      onReload={reload}
      onSignOut={logout}
    />
  );
}

function AccessDeniedContent() {
  const searchParams = useSearchParams();
  const reason = parseReason(searchParams.get("reason"));
  const emailParam = searchParams.get("email");
  const safeEmail = emailParam && EMAIL_SHAPE.test(emailParam) ? emailParam : null;

  if (reason === "not_in_dpt") {
    return <NotInDptDeniedContent />;
  }

  return <AccessDeniedView reason={reason} email={safeEmail} />;
}

export default function AksesDitolakPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <Spinner />
        </AppShell>
      }
    >
      <AccessDeniedContent />
    </Suspense>
  );
}
