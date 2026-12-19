"use client";

import Link from "next/link";
import { CircleCheck, Clock3, LockKeyhole, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Banner, Button, Card, CardTitle, ElectionBadge, PageIntro, Spinner, VoterBadge } from "@/components/ui";
import { firstName, formatDateTime, formatToday } from "@/lib/voting/format";
import { useVoter } from "@/lib/voting/use-voter";
import type { Election, Participant } from "@/lib/voting/types";

export default function BerandaPage() {
  const { data, error, reload, logout } = useVoter();

  if (error) {
    return (
      <AppShell>
        <Banner tone="error">Gagal memuat data. Periksa koneksimu lalu coba lagi.</Banner>
        <Button variant="secondary" onClick={reload}>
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

  const { session, election, participant } = data;

  return (
    <AppShell status={election.status} onSignOut={logout}>
      <PageIntro eyebrow={formatToday()} title={`Selamat datang, ${firstName(session.name)}.`}>
        {subtitle(election, participant)}
      </PageIntro>

      {election.status !== "OPEN" || !participant ? (
        <ElectionClosedCard election={election} />
      ) : (
        <>
          <VoterCard participant={participant} />
          <NextStep participant={participant} onSignOut={logout} />
        </>
      )}
    </AppShell>
  );
}

function subtitle(election: Election, participant: Participant | null) {
  if (election.status !== "OPEN" || !participant) return undefined;
  return {
    PENDING: "Satu langkah lagi sebelum memilih.",
    VALIDATED: "Kamu siap memilih.",
    VOTED: "Suaramu sudah tercatat.",
  }[participant.status];
}

function ElectionClosedCard({ election }: { election: Election }) {
  const draft = election.status === "DRAFT";
  const Icon = draft ? Clock3 : LockKeyhole;
  return (
    <Card className="flex flex-col gap-4">
      <CardTitle aside={<ElectionBadge status={election.status} />}>{election.name}</CardTitle>
      <Icon className="size-6 text-brand" strokeWidth={1.5} aria-hidden />
      <div className="flex flex-col gap-2">
        <p className="font-serif text-base">{draft ? "Pemilu belum dibuka." : "Pemungutan suara telah ditutup."}</p>
        <p className="text-sm leading-relaxed text-ink-2">
          {draft ? "Tunggu pengumuman dari panitia." : "Hasil diumumkan panitia setelah rekapitulasi."}
        </p>
      </div>
    </Card>
  );
}

function VoterCard({ participant }: { participant: Participant }) {
  const statusNote =
    participant.status === "VOTED" && participant.votedAt
      ? `Tercatat ${formatDateTime(participant.votedAt)}`
      : participant.status === "VALIDATED" && participant.validatedAt
        ? `Diverifikasi ${formatDateTime(participant.validatedAt)}`
        : "Menunggu Validator";

  return (
    <Card className="flex flex-col gap-1">
      <CardTitle>Data pemilih</CardTitle>
      <dl className="mt-2 divide-y divide-line">
        <Row label="Nama" value={participant.name} />
        <Row label="Email institusi" value={participant.email} />
        <Row label="NIM" value={participant.nim} />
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

function NextStep({ participant, onSignOut }: { participant: Participant; onSignOut: () => void }) {
  const content: Record<Participant["status"], [LucideIcon, string, string]> = {
    PENDING: [UserCheck, "Temui Validator.", "Tunjukkan KTM di meja Validator."],
    VALIDATED: [CircleCheck, "Saatnya memilih.", "Pilih satu kandidat per jabatan. Suara hanya bisa dikirim sekali."],
    VOTED: [ShieldCheck, "Suaramu sudah tercatat.", "Pilihanmu rahasia. Hasil diumumkan setelah pemilu ditutup."],
  };
  const [Icon, lead, text] = content[participant.status];

  return (
    <Card className="flex flex-col gap-4">
      <CardTitle>Langkah berikutnya</CardTitle>
      <Icon className="size-6 text-brand" strokeWidth={1.5} aria-hidden />
      <div className="flex flex-col gap-2">
        <p className="font-serif text-base">{lead}</p>
        <p className="text-sm leading-relaxed text-ink-2">{text}</p>
      </div>
      {participant.status === "VALIDATED" && (
        <Link
          href="/surat-suara"
          className="inline-flex min-h-11 items-center justify-center rounded-control bg-brand px-5 text-sm font-semibold text-surface hover:bg-brand-hover"
        >
          Buka surat suara
        </Link>
      )}
      {participant.status === "PENDING" && (
        <Button variant="secondary" onClick={() => window.location.reload()}>
          Muat ulang status
        </Button>
      )}
      {participant.status === "VOTED" && (
        <Button variant="secondary" onClick={onSignOut}>
          Keluar
        </Button>
      )}
    </Card>
  );
}
