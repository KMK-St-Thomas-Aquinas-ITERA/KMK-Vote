"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleCheck, Clock3, LockKeyhole, UserX } from "lucide-react";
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

  // VOT-FR-04: yang sudah memilih langsung ke /selesai.
  useEffect(() => {
    if (hasVoted) router.replace("/selesai");
  }, [hasVoted, router]);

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
  if (!data || hasVoted) {
    return (
      <AppShell>
        <Spinner />
      </AppShell>
    );
  }

  const { session, election, participant, inDpt, notInDptNim, notInDptMessage } = data;
  const pageTitle =
    !election || election.status !== "OPEN"
      ? election?.name || "Pemira KMK ITERA"
      : !inDpt || !participant
        ? "Verifikasi DPT"
        : election.name;

  return (
    <AppShell status={election?.status} onSignOut={logout}>
      <PageIntro eyebrow={formatToday()} title={pageTitle}>
        {subtitle(election, participant, inDpt, session.email)}
      </PageIntro>

      {!election || election.status !== "OPEN" ? (
        <ElectionClosedCard election={election} participant={participant} onSignOut={logout} />
      ) : !inDpt || !participant ? (
        <NotInDptCard
          election={election}
          nim={notInDptNim ?? null}
          email={session.email}
          message={notInDptMessage ?? null}
          reloading={reloading}
          onReload={reload}
          onSignOut={logout}
        />
      ) : (
        <>
          <VoterCard participant={participant} />
          <NextStep />
        </>
      )}
    </AppShell>
  );
}

function subtitle(election: Election | null, participant: Participant | null, inDpt: boolean, email: string) {
  if (!election || election.status !== "OPEN") return `Masuk sebagai ${email}`;
  if (!inDpt || !participant) return "NIM belum ditemukan pada Daftar Pemilih Tetap periode ini";
  return "Terdaftar di Daftar Pemilih Tetap dan siap menggunakan hak pilih";
}

function NotInDptCard({
  election,
  nim,
  email,
  message,
  reloading,
  onReload,
  onSignOut,
}: {
  election: Election;
  nim: string | null;
  email: string;
  message: string | null;
  reloading: boolean;
  onReload: () => void;
  onSignOut: () => void;
}) {
  return (
    <Card accent className="flex flex-col gap-5">
      <div className="flex items-start gap-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-control bg-danger-bg text-danger" aria-hidden>
          <UserX className="size-[18px]" strokeWidth={1.5} />
        </span>
        <div className="min-w-0 flex-1">
          <CardTitle aside={<ElectionBadge status={election.status} />}>NIM belum terdaftar di DPT</CardTitle>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
            {message ||
              "NIM kamu belum tercantum pada Daftar Pemilih Tetap periode ini. Jika kamu anggota KMK ITERA, hubungi panitia atau Validator untuk penambahan DPT susulan."}
          </p>
        </div>
      </div>

      <dl className="divide-y divide-line rounded-control border border-line bg-canvas/80 px-4">
        <Row label="Email institusi" value={email} />
        {nim && <Row label="NIM terdeteksi" value={nim} mono />}
      </dl>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Button onClick={onReload} loading={reloading} className="sm:flex-1">
          Muat ulang status
        </Button>
        <Button variant="secondary" onClick={onSignOut} className="sm:w-auto">
          Keluar
        </Button>
      </div>
    </Card>
  );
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
        <span className="grid size-10 shrink-0 place-items-center rounded-control bg-sunken text-brand" aria-hidden>
          <Icon className="size-[18px]" strokeWidth={1.5} />
        </span>
        <div className="min-w-0 flex-1">
          <CardTitle aside={<ElectionBadge status={election?.status ?? "DRAFT"} />}>
            {notOpened ? "Pemilihan belum dibuka" : "Pemungutan suara selesai"}
          </CardTitle>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
            {notOpened
              ? "Belum ada periode pemilihan yang sedang berlangsung. Pantau informasi resmi dari panitia KMK ITERA untuk jadwal pembukaan bilik suara."
              : `Pemungutan suara ${election.name} telah ditutup.${votedInClosedPeriod ? " Terima kasih, partisipasimu sudah tercatat." : ""} Hasil rekapitulasi dan jadwal periode berikutnya diumumkan panitia.`}
          </p>
        </div>
      </div>

      {votedInClosedPeriod && participant?.votedAt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-canvas/80 px-4 py-3">
          <p className="text-xs text-ink-2 tabular-nums">Tercatat {formatDateTime(participant.votedAt)}</p>
          <VoterBadge status="VOTED" />
        </div>
      )}

      <div className="flex justify-end border-t border-line pt-4">
        <Button variant="secondary" onClick={onSignOut} className="w-full sm:w-auto">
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
      <CardTitle aside={<VoterBadge status={participant.status} />}>Kartu pemilih</CardTitle>
      <dl className="mt-1 divide-y divide-line">
        <Row label="Nama lengkap" value={participant.fullName} />
        <Row label="NIM" value={participant.nim} mono />
        {prodiLine && <Row label="Program studi" value={prodiLine} />}
        <Row label="Email institusi" value={participant.email} />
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
      <dd className={`row-start-2 mt-0.5 text-sm font-medium text-ink wrap-anywhere ${mono ? "tabular-nums" : ""}`}>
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
        <span className="grid size-10 shrink-0 place-items-center rounded-control bg-open-bg text-open-text" aria-hidden>
          <CircleCheck className="size-[18px]" strokeWidth={1.5} />
        </span>
        <div className="min-w-0 flex-1">
          <CardTitle>Siap menuju surat suara</CardTitle>
          <p className="mt-1 text-sm leading-relaxed text-ink-2">
            Pilih tepat satu kandidat untuk setiap jabatan. Suara yang sudah dikirim bersifat final dan tidak dapat diubah.
          </p>
        </div>
      </div>

      <Link
        href="/surat-suara"
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control bg-brand px-5 text-sm font-medium text-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-brand-hover active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span>Buka surat suara</span>
        <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
      </Link>
    </Card>
  );
}
