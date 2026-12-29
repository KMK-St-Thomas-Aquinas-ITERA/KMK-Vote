"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Sprout } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Banner, Button, Card, CardTitle, PageIntro, Spinner, VoterBadge } from "@/components/ui";
import { formatDateTime, formatToday } from "@/lib/voting/format";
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
      <PageIntro eyebrow={formatToday()} title="Suara tercatat">
        Terima kasih atas partisipasimu dalam {election.name}.
      </PageIntro>

      <Card accent className="flex flex-col gap-4">
        <div className="flex items-start gap-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-open-bg text-open-text" aria-hidden>
            <ShieldCheck className="size-[18px]" strokeWidth={1.5} />
          </span>
          <div className="min-w-0 flex-1">
            <CardTitle aside={<VoterBadge status="VOTED" />}>Bukti partisipasi</CardTitle>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
              Pilihanmu disimpan terpisah dari data pemilih dan tidak ditampilkan kepada panitia maupun pihak lain di aplikasi.
            </p>
          </div>
        </div>

        {participant.votedAt && (
          <div className="rounded-control border border-line bg-canvas/80 px-4 py-3 text-xs text-ink-2 tabular-nums">
            Tercatat {formatDateTime(participant.votedAt)}
          </div>
        )}
      </Card>

      <Card className="flex flex-col gap-5">
        <div className="flex items-start gap-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-sunken text-brand" aria-hidden>
            <Sprout className="size-[18px]" strokeWidth={1.5} />
          </span>
          <div className="min-w-0 flex-1">
            <CardTitle>Menunggu pengumuman hasil</CardTitle>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">
              Rekapitulasi suara diumumkan panitia setelah seluruh pemungutan suara ditutup. Kamu dapat keluar dari akun sekarang.
            </p>
          </div>
        </div>

        <div className="flex justify-end border-t border-line pt-4">
          <Button variant="secondary" onClick={logout} className="w-full sm:w-auto">
            Keluar dari akun
          </Button>
        </div>
      </Card>
    </AppShell>
  );
}
