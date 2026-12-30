"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, LogOut } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { LoginView } from "@/components/login-view";
import { Banner, Button, Card, Mascot, PageIntro, Spinner, VoterBadge } from "@/components/ui";
import { formatDateTime } from "@/lib/voting/format";
import { useVoter } from "@/lib/voting/use-voter";
import type { Election, Participant } from "@/lib/voting/types";

export default function BerandaPage() {
  return (
    <Suspense
      fallback={
        <AppShell narrow>
          <Spinner />
        </AppShell>
      }
    >
      <BerandaContent />
    </Suspense>
  );
}

function BerandaContent() {
  const router = useRouter();
  const { data, unauthenticated, authError, error, reloading, reload, logout } = useVoter({
    redirectWhenSignedOut: false,
  });
  const hasVoted = data?.election?.status === "OPEN" && data.participant?.status === "VOTED";
  const readyToVote =
    data?.election?.status === "OPEN" &&
    data.inDpt &&
    data.participant?.status === "BELUM_MEMILIH";
  const notInDpt = data?.election?.status === "OPEN" && (!data.inDpt || !data.participant);

  // VOT-FR-03/04: pemilih DPT aktif langsung ke surat suara; yang sudah memilih ke /selesai;
  // yang NIM-nya belum terdaftar di DPT langsung ke halaman khusus /akses-ditolak.
  useEffect(() => {
    if (hasVoted) router.replace("/selesai");
    else if (readyToVote) router.replace("/surat-suara");
    else if (notInDpt) router.replace("/akses-ditolak?reason=not_in_dpt");
  }, [hasVoted, readyToVote, notInDpt, router]);

  if (unauthenticated) {
    return <LoginView fallbackError={authError} />;
  }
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
  if (!data || hasVoted || readyToVote || notInDpt) {
    return (
      <AppShell narrow>
        <Spinner label={readyToVote ? "Membuka surat suara" : "Memuat"} />
      </AppShell>
    );
  }

  const { session, election, participant } = data;

  if (!election || election.status !== "OPEN") {
    return (
      <AppShell narrow status={election?.status} onSignOut={logout}>
        <ElectionClosedView
          election={election}
          participant={participant}
          email={session.email}
          onSignOut={logout}
        />
      </AppShell>
    );
  }

  return (
    <AppShell narrow status={election.status} onSignOut={logout}>
      <PageIntro centered eyebrow={election.name} title="Kamu siap memilih">
        Data pemilihmu terverifikasi. Lanjutkan ke surat suara untuk memilih kandidat.
      </PageIntro>

      {participant && <VoterCard participant={participant} />}

      <Link
        href="/surat-suara"
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border-2 border-ink border-b-[4px] border-b-brand-deep bg-ink px-5 text-sm font-semibold text-canvas transition-[background-color,transform] duration-150 hover:bg-brand-hover active:translate-y-[1px] active:border-b-[3px]"
      >
        <span>Mulai memilih</span>
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </Link>
    </AppShell>
  );
}

function ElectionClosedView({
  election,
  participant,
  email,
  onSignOut,
}: {
  election: Election | null;
  participant: Participant | null;
  email: string;
  onSignOut: () => void;
}) {
  const notOpened = !election || election.status === "DRAFT";
  const votedInClosedPeriod = !notOpened && participant?.status === "VOTED";

  return (
    <>
      <div className="flex flex-col items-center gap-4 pt-2 text-center">
        <Mascot kind={votedInClosedPeriod ? "success" : "waiting"} size={156} />
        <PageIntro
          centered
          eyebrow={election?.name || "PEMIRA KMK ITERA"}
          title={notOpened ? "Pemungutan suara belum dibuka" : "Pemungutan suara sudah selesai"}
        >
          {notOpened
            ? "Saat ini belum ada pemilihan yang sedang dibuka. Pantau pengumuman resmi panitia KMK ITERA, lalu kembali saat jadwal voting dimulai."
            : `Pemungutan suara ${election.name} telah berakhir.${votedInClosedPeriod ? " Terima kasih, suaramu sudah masuk." : ""} Hasil akan diumumkan oleh panitia KMK ITERA.`}
        </PageIntro>
      </div>

      <Card className="p-0">
        <dl className="divide-y divide-line px-5">
          <div className="py-3.5">
            <dt className="font-mono text-[11px] text-ink-3">Akun aktif</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink wrap-anywhere">{email}</dd>
          </div>
          {votedInClosedPeriod && participant?.votedAt && (
            <div className="flex items-center justify-between gap-3 py-3.5">
              <div>
                <dt className="font-mono text-[11px] text-ink-3">Suara tercatat</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-ink tabular-nums">
                  {formatDateTime(participant.votedAt)}
                </dd>
              </div>
              <VoterBadge status="VOTED" />
            </div>
          )}
        </dl>
      </Card>

      <div className="flex flex-col gap-2.5">
        <a
          href="https://kmk.ukm.itera.ac.id/"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border-2 border-ink border-b-[4px] border-b-brand-deep bg-ink px-5 text-sm font-semibold text-canvas transition-[background-color,transform] duration-150 hover:bg-brand-hover active:translate-y-[1px] active:border-b-[3px]"
        >
          <span>Kembali ke website KMK</span>
          <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
        </a>
        <Button variant="secondary" onClick={onSignOut} className="w-full">
          <LogOut className="size-4" strokeWidth={1.75} aria-hidden />
          Keluar dari akun
        </Button>
      </div>
    </>
  );
}

function VoterCard({ participant }: { participant: Participant }) {
  const prodiLine = [participant.studyProgram, participant.cohortYear ? `Angkatan ${participant.cohortYear}` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card className="p-0">
      <dl className="divide-y divide-line px-5">
        <div className="flex items-center justify-between gap-3 py-3.5">
          <div>
            <dt className="font-mono text-[11px] text-ink-3">Nama lengkap</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink wrap-anywhere">{participant.fullName}</dd>
          </div>
          <VoterBadge status={participant.status} />
        </div>
        <div className="py-3.5">
          <dt className="font-mono text-[11px] text-ink-3">NIM</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold text-ink tabular-nums">{participant.nim}</dd>
        </div>
        {prodiLine && (
          <div className="py-3.5">
            <dt className="font-mono text-[11px] text-ink-3">Program studi</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink wrap-anywhere">{prodiLine}</dd>
          </div>
        )}
      </dl>
    </Card>
  );
}
