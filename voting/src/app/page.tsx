"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, CircleCheck, Clock3, LockKeyhole } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { LoginView } from "@/components/login-view";
import { Banner, Button, Card, CardTitle, ElectionBadge, PageIntro, Spinner, VoterBadge } from "@/components/ui";
import { formatDateTime, formatToday } from "@/lib/voting/format";
import { useVoter } from "@/lib/voting/use-voter";
import type { Election, Participant } from "@/lib/voting/types";

export default function BerandaPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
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
      <AppShell>
        <Banner tone="error">{error}</Banner>
        <Button variant="secondary" onClick={reload} loading={reloading}>
          Coba lagi
        </Button>
      </AppShell>
    );
  }
  if (!data || hasVoted || readyToVote || notInDpt) {
    return (
      <AppShell>
        <Spinner label={readyToVote ? "Membuka surat suara" : "Memuat"} />
      </AppShell>
    );
  }

  const { session, election, participant, inDpt } = data;
  const pageTitle =
    !election || election.status !== "OPEN"
      ? election?.name || "Pemilihan KMK ITERA"
      : election.name;

  return (
    <AppShell status={election?.status} onSignOut={logout}>
      <PageIntro eyebrow={formatToday()} title={pageTitle}>
        {subtitle(election, participant, inDpt, session.email)}
      </PageIntro>

      {!election || election.status !== "OPEN" ? (
        <ElectionClosedCard election={election} participant={participant} onSignOut={logout} />
      ) : participant ? (
        <>
          <VoterCard participant={participant} />
          <NextStep />
        </>
      ) : null}
    </AppShell>
  );
}

function subtitle(election: Election | null, participant: Participant | null, inDpt: boolean, email: string) {
  if (!election || election.status !== "OPEN") return `Akun aktif: ${email}`;
  if (!inDpt || !participant) return "NIM kamu belum ditemukan pada daftar pemilih periode ini";
  return "Namamu sudah terdaftar — silakan lanjut ke halaman surat suara";
}

function ElectionClosedCard({
  election,
  participant,
  onSignOut,
}: {
  election: Election | null;
  participant: Participant | null;
  onSignOut: () => void;
}) {
  const notOpened = !election || election.status === "DRAFT";
  const Icon = notOpened ? Clock3 : LockKeyhole;
  const votedInClosedPeriod = !notOpened && participant?.status === "VOTED";

  return (
    <Card accent className="flex flex-col gap-5">
      <div className="flex items-start gap-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-header text-gold-ink" aria-hidden>
          <Icon className="size-[18px]" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <CardTitle aside={<ElectionBadge status={election?.status ?? "DRAFT"} />}>
            {notOpened ? "Pemungutan suara belum dibuka" : "Pemungutan suara sudah selesai"}
          </CardTitle>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
            {notOpened
              ? "Saat ini belum ada pemilihan yang sedang dibuka. Pantau pengumuman resmi dari panitia KMK ITERA, lalu kembali ke halaman ini saat jadwal voting dimulai."
              : `Pemungutan suara ${election.name} telah berakhir.${votedInClosedPeriod ? " Terima kasih, suaramu sudah masuk." : ""} Hasil pemilihan akan diumumkan oleh panitia KMK ITERA.`}
          </p>
        </div>
      </div>

      {votedInClosedPeriod && participant?.votedAt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-canvas/80 px-4 py-3">
          <p className="text-xs text-ink-2 tabular-nums">Suara tercatat {formatDateTime(participant.votedAt)}</p>
          <VoterBadge status="VOTED" />
        </div>
      )}

      <div className="flex flex-col gap-2.5 border-t border-line pt-4 sm:flex-row sm:justify-between">
        <a
          href="https://kmk.ukm.itera.ac.id/"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-line-strong bg-surface px-4 text-sm font-bold text-ink transition-colors hover:bg-sunken"
        >
          <span>Kembali ke web KMK</span>
          <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
        </a>
        <Button variant="secondary" onClick={onSignOut}>
          Keluar dari akun
        </Button>
      </div>
    </Card>
  );
}

function VoterCard({ participant }: { participant: Participant }) {
  const prodiLine = [participant.studyProgram, participant.cohortYear ? `Angkatan ${participant.cohortYear}` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card accent className="flex flex-col gap-2">
      <CardTitle aside={<VoterBadge status={participant.status} />}>Data pemilihmu</CardTitle>
      <dl className="mt-1 divide-y divide-line">
        <Row label="Nama lengkap" value={participant.fullName} />
        <Row label="NIM" value={participant.nim} mono />
        {prodiLine && <Row label="Program studi" value={prodiLine} />}
        <Row label="Email ITERA" value={participant.email} />
      </dl>
    </Card>
  );
}

function Row({
  label,
  value,
  aside,
  mono = false,
}: {
  label: string;
  value: string;
  aside?: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-3">
      <dt className="row-start-1 text-xs text-ink-3">{label}</dt>
      <dd className={`row-start-2 mt-0.5 text-sm font-bold text-ink wrap-anywhere ${mono ? "tabular-nums" : ""}`}>
        {value}
      </dd>
      {aside && <dd className="col-start-2 row-span-2 row-start-1">{aside}</dd>}
    </div>
  );
}

function NextStep() {
  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-start gap-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-open-bg text-open-text" aria-hidden>
          <CircleCheck className="size-[18px]" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <CardTitle>Kamu sudah bisa memilih</CardTitle>
          <p className="mt-1 text-sm leading-relaxed text-ink-2">
            Klik tombol di bawah untuk melihat kandidat dan memilih. Ingat, suara hanya bisa dikirim satu kali.
          </p>
        </div>
      </div>

      <Link
        href="/surat-suara"
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control bg-coral-ink px-5 text-sm font-bold text-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-coral-hover active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-ink"
      >
        <span>Mulai memilih</span>
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </Link>
    </Card>
  );
}
