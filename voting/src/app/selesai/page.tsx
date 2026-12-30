"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, LogOut } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Banner, Button, Mascot, PageIntro, Spinner } from "@/components/ui";
import { formatDateTime } from "@/lib/voting/format";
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
      <AppShell narrow>
        <Banner tone="error">{error}</Banner>
        <Button variant="secondary" onClick={reload} loading={reloading}>
          Coba lagi
        </Button>
      </AppShell>
    );
  }

  if (!data || !election || participant?.status !== "VOTED") {
    return (
      <AppShell narrow>
        <Spinner />
      </AppShell>
    );
  }

  const firstName = participant.fullName.trim().split(/\s+/)[0] || "";

  return (
    <AppShell narrow status={election.status} onSignOut={logout}>
      <div className="flex flex-col items-center gap-4 pt-2 text-center">
        <Mascot kind="success" size={164} />
        <PageIntro centered eyebrow={election.name} title="Suaramu sudah tercatat">
          Terima kasih sudah berpartisipasi
          {firstName ? (
            <>
              , <strong className="font-bold text-coral-ink">{firstName}</strong>
            </>
          ) : null}
          . Pilihanmu disimpan secara rahasia dan terpisah dari data dirimu.
        </PageIntro>
      </div>

      {/* 2 kartu ringkasan simetris gaya Opelia (154244) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col items-center justify-center rounded-card border-[1.5px] border-line bg-surface p-5 text-center">
          <span className="text-lg font-semibold text-open-text">Tercatat</span>
          <span className="mt-1 text-xs text-ink-3">Status hak pilih</span>
        </div>
        <div className="flex flex-col items-center justify-center rounded-card border-[1.5px] border-line bg-surface p-5 text-center">
          <span className="whitespace-nowrap font-mono text-[13px] font-semibold text-ink tabular-nums">
            {participant.votedAt ? formatDateTime(participant.votedAt) : "Baru saja"}
          </span>
          <span className="mt-1 text-xs text-ink-3">Waktu suara masuk</span>
        </div>
      </div>

      <p className="text-center text-xs leading-relaxed text-ink-2">
        Hasil rekapitulasi akan diumumkan panitia KMK St. Thomas Aquinas ITERA setelah waktu pemungutan suara berakhir.
      </p>

      <div className="mt-2 flex flex-col gap-2.5">
        <a
          href="https://kmk.ukm.itera.ac.id/"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border-2 border-ink border-b-[4px] border-b-brand-deep bg-ink px-5 text-sm font-semibold text-canvas transition-[background-color,transform] duration-150 hover:bg-brand-hover active:translate-y-[1px] active:border-b-[3px]"
        >
          <span>Kembali ke website KMK</span>
          <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
        </a>
        <Button variant="secondary" onClick={logout} className="w-full">
          <LogOut className="size-4" strokeWidth={1.75} aria-hidden />
          Keluar dari akun
        </Button>
      </div>
    </AppShell>
  );
}
