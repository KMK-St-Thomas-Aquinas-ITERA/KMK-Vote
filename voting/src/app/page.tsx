"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, Clock3, LockKeyhole, UserX } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { LoginView } from "@/components/login-view";
import { Banner, Button, Card, CardTitle, ElectionBadge, PageIntro, Spinner, VoterBadge } from "@/components/ui";
import { firstName, formatDateTime, formatToday } from "@/lib/voting/format";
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
  const greetingName = participant?.fullName || session.name;

  return (
    <AppShell status={election?.status} onSignOut={logout}>
      <PageIntro eyebrow={formatToday()} title={`Selamat datang, ${firstName(greetingName)}.`}>
        {subtitle(election, participant, inDpt)}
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

function subtitle(election: Election | null, participant: Participant | null, inDpt: boolean) {
  if (!election || election.status !== "OPEN") return undefined;
  if (!inDpt || !participant) return "NIM kamu belum terdaftar di Daftar Pemilih Tetap.";
  return "Kamu terdaftar di DPT dan siap memilih.";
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
    <Card className="flex flex-col gap-4">
      <CardTitle aside={<ElectionBadge status={election.status} />}>{election.name}</CardTitle>
      <UserX className="size-6 text-danger" strokeWidth={1.5} aria-hidden />
      <div className="flex flex-col gap-2">
        <p className="font-serif text-base">NIM belum terdaftar di DPT.</p>
        <p className="text-sm leading-relaxed text-ink-2">
          {message ||
            "NIM kamu tidak terdaftar sebagai pemilih tetap pada periode ini. Jika kamu anggota KMK, silakan hubungi panitia/Validator untuk verifikasi dan penambahan DPT susulan."}
        </p>
      </div>
      <dl className="divide-y divide-line rounded-control bg-canvas px-4">
        <Row label="Email institusi" value={email} />
        {nim && <Row label="NIM terdeteksi" value={nim} />}
      </dl>
      <div className="flex flex-col gap-2">
        <Button onClick={onReload} loading={reloading}>
          Muat ulang status
        </Button>
        <Button variant="secondary" onClick={onSignOut}>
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
    <Card className="flex flex-col gap-4">
      <CardTitle aside={election ? <ElectionBadge status={election.status} /> : <ElectionBadge status="DRAFT" />}>
        {election ? election.name : "Pemilu KMK"}
      </CardTitle>
      <Icon className="size-6 text-brand" strokeWidth={1.5} aria-hidden />
      <div className="flex flex-col gap-2">
        <p className="font-serif text-base">{notOpened ? "Pemilu belum dibuka." : "Belum ada pemilihan yang sedang berlangsung."}</p>
        <p className="text-sm leading-relaxed text-ink-2">
          {notOpened
            ? "Belum ada periode pemilihan yang sedang berlangsung. Tunggu pengumuman dari panitia."
            : `Pemungutan suara ${election.name} sudah selesai.${votedInClosedPeriod ? " Terima kasih, suaramu sudah tercatat." : ""} Hasil dan jadwal periode berikutnya diumumkan panitia.`}
        </p>
      </div>
      {votedInClosedPeriod && participant?.votedAt && (
        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <p className="text-xs text-ink-2">Tercatat {formatDateTime(participant.votedAt)}</p>
          <VoterBadge status="VOTED" />
        </div>
      )}
      <Button variant="secondary" onClick={onSignOut}>
        Keluar
      </Button>
    </Card>
  );
}

function VoterCard({ participant }: { participant: Participant }) {
  const prodiLine = [participant.studyProgram, participant.cohortYear ? `Angkatan ${participant.cohortYear}` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card className="flex flex-col gap-1">
      <CardTitle>Data pemilih</CardTitle>
      <dl className="mt-2 divide-y divide-line">
        <Row label="Nama lengkap" value={participant.fullName} />
        <Row label="NIM" value={participant.nim} />
        {prodiLine && <Row label="Program studi" value={prodiLine} />}
        <Row label="Email institusi" value={participant.email} />
        <Row label="Status pemilih" value="Terdaftar di DPT" aside={<VoterBadge status={participant.status} />} />
      </dl>
    </Card>
  );
}

function Row({ label, value, aside }: { label: string; value: string; aside?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-3">
      <dt className="row-start-2 text-xs text-ink-2">{label}</dt>
      <dd className="row-start-1 text-sm font-semibold text-ink wrap-anywhere">{value}</dd>
      {aside && <dd className="col-start-2 row-span-2 row-start-1">{aside}</dd>}
    </div>
  );
}

function NextStep() {
  return (
    <Card className="flex flex-col gap-4">
      <CardTitle>Langkah berikutnya</CardTitle>
      <CircleCheck className="size-6 text-brand" strokeWidth={1.5} aria-hidden />
      <div className="flex flex-col gap-2">
        <p className="font-serif text-base">Saatnya memilih.</p>
        <p className="text-sm leading-relaxed text-ink-2">
          Pilih satu kandidat per jabatan. Suara hanya bisa dikirim sekali.
        </p>
      </div>
      <Link
        href="/surat-suara"
        className="inline-flex min-h-11 items-center justify-center rounded-control bg-brand px-5 text-sm font-semibold text-surface hover:bg-brand-hover"
      >
        Buka surat suara
      </Link>
    </Card>
  );
}
