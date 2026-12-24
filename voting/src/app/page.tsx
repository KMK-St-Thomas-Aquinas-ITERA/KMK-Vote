"use client";

import Link from "next/link";
import { CircleCheck, Clock3, LockKeyhole, ShieldCheck, UserX } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Banner, Button, Card, CardTitle, ElectionBadge, PageIntro, Spinner, VoterBadge } from "@/components/ui";
import { firstName, formatDateTime, formatToday } from "@/lib/voting/format";
import { useVoter } from "@/lib/voting/use-voter";
import type { Election, Participant } from "@/lib/voting/types";

export default function BerandaPage() {
  const { data, error, reloading, reload, logout } = useVoter();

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
  if (!data) {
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
          <NextStep participant={participant} onSignOut={logout} />
        </>
      )}
    </AppShell>
  );
}

function subtitle(election: Election | null, participant: Participant | null, inDpt: boolean) {
  if (!election || election.status !== "OPEN") return undefined;
  if (!inDpt || !participant) return "NIM kamu belum terdaftar di Daftar Pemilih Tetap.";
  return {
    BELUM_MEMILIH: "Kamu terdaftar di DPT dan siap memilih.",
    VOTED: "Suaramu sudah tercatat.",
  }[participant.status];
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
        <p className="font-serif text-base">{notOpened ? "Pemilu belum dibuka." : "Pemungutan suara telah ditutup."}</p>
        <p className="text-sm leading-relaxed text-ink-2">
          {notOpened
            ? "Belum ada periode pemilihan yang sedang berlangsung. Tunggu pengumuman dari panitia."
            : votedInClosedPeriod
              ? "Terima kasih, suaramu sudah tercatat pada periode ini. Hasil diumumkan panitia setelah rekapitulasi."
              : "Hasil diumumkan panitia setelah rekapitulasi."}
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
  const statusNote =
    participant.status === "VOTED" && participant.votedAt
      ? `Tercatat ${formatDateTime(participant.votedAt)}`
      : "Terdaftar di DPT";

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
        <Row label="Status pemilih" value={statusNote} aside={<VoterBadge status={participant.status} />} />
      </dl>
    </Card>
  );
}

function Row({ label, value, aside }: { label: string; value: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <dd className="break-all text-sm font-semibold text-ink">{value}</dd>
        <dt className="text-xs text-ink-2">{label}</dt>
      </div>
      {aside}
    </div>
  );
}

function NextStep({
  participant,
  onSignOut,
}: {
  participant: Participant;
  onSignOut: () => void;
}) {
  const isVoted = participant.status === "VOTED";
  const Icon = isVoted ? ShieldCheck : CircleCheck;
  const lead = isVoted ? "Suaramu sudah tercatat." : "Saatnya memilih.";
  const text = isVoted
    ? "Pilihanmu rahasia. Hasil diumumkan setelah pemilu ditutup."
    : "Pilih satu kandidat per jabatan. Suara hanya bisa dikirim sekali.";

  return (
    <Card className="flex flex-col gap-4">
      <CardTitle>Langkah berikutnya</CardTitle>
      <Icon className="size-6 text-brand" strokeWidth={1.5} aria-hidden />
      <div className="flex flex-col gap-2">
        <p className="font-serif text-base">{lead}</p>
        <p className="text-sm leading-relaxed text-ink-2">{text}</p>
      </div>
      {!isVoted ? (
        <Link
          href="/surat-suara"
          className="inline-flex min-h-11 items-center justify-center rounded-control bg-brand px-5 text-sm font-semibold text-surface hover:bg-brand-hover"
        >
          Buka surat suara
        </Link>
      ) : (
        <Button variant="secondary" onClick={onSignOut}>
          Keluar
        </Button>
      )}
    </Card>
  );
}
