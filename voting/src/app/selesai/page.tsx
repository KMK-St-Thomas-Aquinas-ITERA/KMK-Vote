"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, ShieldCheck, Sprout } from "lucide-react";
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
      <PageIntro eyebrow={formatToday()} title="Terima kasih, suaramu sudah masuk">
        Partisipasimu dalam {election.name} telah tercatat dengan aman.
      </PageIntro>

      <Card accent className="flex flex-col gap-4">
        <div className="flex items-start gap-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-open-bg text-open-text" aria-hidden>
            <ShieldCheck className="size-[18px]" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <CardTitle aside={<VoterBadge status="VOTED" />}>Suara tersimpan aman</CardTitle>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
              Pilihanmu disimpan terpisah dari data dirimu, sehingga panitia tidak dapat mengetahui siapa kandidat yang kamu pilih.
            </p>
          </div>
        </div>

        {participant.votedAt && (
          <div className="rounded-control border border-line bg-canvas/80 px-4 py-3 text-xs font-bold text-ink-2 tabular-nums">
            Tercatat pada {formatDateTime(participant.votedAt)}
          </div>
        )}
      </Card>

      <Card className="flex flex-col gap-5">
        <div className="flex items-start gap-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-header text-ink" aria-hidden>
            <Sprout className="size-[18px]" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <CardTitle>Tunggu pengumuman hasil</CardTitle>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">
              Hasil rekapitulasi akan diumumkan panitia KMK ITERA setelah seluruh waktu pemungutan suara berakhir.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-line pt-4 sm:flex-row sm:justify-between">
          <a
            href="https://kmk.ukm.itera.ac.id/"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-line-strong bg-surface px-4 text-sm font-bold text-ink transition-colors hover:bg-sunken"
          >
            <span>Kembali ke web KMK</span>
            <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
          </a>
          <Button variant="secondary" onClick={logout}>
            Keluar dari akun
          </Button>
        </div>
      </Card>
    </AppShell>
  );
}
