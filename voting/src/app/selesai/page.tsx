"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sprout } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Banner, Button, Card, CardTitle, PageIntro, Spinner, VoterBadge } from "@/components/ui";
import { firstName, formatDateTime, formatToday } from "@/lib/voting/format";
import { useVoter } from "@/lib/voting/use-voter";

export default function SelesaiPage() {
  const router = useRouter();
  const { data, error, reloading, reload, logout } = useVoter();
  const election = data?.election ?? null;
  const participant = data?.participant ?? null;

  // Status selalu berasal dari database, bukan state browser (VOT-FR-04).
  useEffect(() => {
    if (data && participant?.status !== "VOTED") router.replace("/");
  }, [data, participant, router]);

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

  if (!data || !election || participant?.status !== "VOTED") {
    return (
      <AppShell>
        <Spinner />
      </AppShell>
    );
  }

  return (
    <AppShell status={election.status} onSignOut={logout}>
      <PageIntro eyebrow={formatToday()} title={`Terima kasih, ${firstName(participant.fullName || data.session.name)}.`}>
        Suaramu sudah tercatat untuk {election.name}.
      </PageIntro>

      <Card className="flex flex-col gap-3">
        <CardTitle aside={<VoterBadge status="VOTED" />}>Suara tersimpan</CardTitle>
        <p className="text-sm leading-relaxed text-ink-2">Pilihanmu disimpan terpisah dari data dirimu dan tidak ditampilkan ke panitia di aplikasi.</p>
        {participant.votedAt && <p className="text-xs text-ink-3">Tercatat {formatDateTime(participant.votedAt)}</p>}
      </Card>

      <Card className="flex flex-col gap-4">
        <CardTitle>Langkah berikutnya</CardTitle>
        <Sprout className="size-6 text-brand" strokeWidth={1.5} aria-hidden />
        <div className="flex flex-col gap-2">
          <p className="font-serif text-base">Hasil diumumkan setelah pemilu ditutup.</p>
          <p className="text-sm leading-relaxed text-ink-2">Kamu boleh keluar sekarang.</p>
        </div>
        <Button variant="secondary" onClick={logout}>
          Keluar
        </Button>
      </Card>
    </AppShell>
  );
}
