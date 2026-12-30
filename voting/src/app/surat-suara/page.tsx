"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Info, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CandidateCard } from "@/components/candidate-card";
import { Banner, Button, Card, CardTitle, PageIntro, Spinner } from "@/components/ui";
import { getBallot, getVoterStatus, submitBallot, VotingError } from "@/lib/voting/api";
import { useVoter } from "@/lib/voting/use-voter";
import type { Position, Selections } from "@/lib/voting/types";

export default function SuratSuaraPage() {
  const router = useRouter();
  const { data, error, reload, logout } = useVoter();
  const [positions, setPositions] = useState<Position[] | null>(null);
  const [ballotError, setBallotError] = useState<string | null>(null);
  const [selections, setSelections] = useState<Selections>({});
  const [showMissing, setShowMissing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<"network" | string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const dialogRef = useRef<HTMLDialogElement>(null);

  const election = data?.election ?? null;
  const participant = data?.participant ?? null;

  // Gate bilik suara: hanya periode OPEN, terdaftar di DPT, dan belum memilih.
  useEffect(() => {
    if (!data) return;
    if (!election || election.status !== "OPEN") {
      router.replace("/");
      return;
    }
    if (!data.inDpt || !participant || participant.status !== "BELUM_MEMILIH") {
      router.replace(participant?.status === "VOTED" ? "/selesai" : "/akses-ditolak?reason=not_in_dpt");
      return;
    }

    let active = true;
    getBallot(election.id)
      .then((loaded) => {
        if (!active) return;
        if (loaded.length === 0) {
          setBallotError("Daftar kandidat belum tersedia. Coba lagi atau hubungi panitia.");
          return;
        }
        setBallotError(null);
        setPositions(loaded);
      })
      .catch(() => {
        if (active) setBallotError("Daftar kandidat gagal dimuat. Periksa koneksimu lalu coba lagi.");
      });

    return () => {
      active = false;
    };
  }, [data, election, participant, router]);

  // <dialog> bawaan browser mengunci fokus dan menangani Escape.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirming && !dialog.open) dialog.showModal();
    if (!confirming && dialog.open) dialog.close();
  }, [confirming]);

  if (error) {
    return (
      <AppShell>
        <Banner tone="error">{error}</Banner>
        <Button variant="secondary" onClick={reload}>
          Coba lagi
        </Button>
      </AppShell>
    );
  }

  if (ballotError && !positions) {
    return (
      <AppShell status={election?.status} onSignOut={logout}>
        <Banner tone="error">{ballotError}</Banner>
        <Button
          variant="secondary"
          onClick={() => {
            setBallotError(null);
            reload();
          }}
        >
          Coba lagi
        </Button>
      </AppShell>
    );
  }

  if (!data || !election || !positions) {
    return (
      <AppShell>
        <Spinner label="Membuka surat suara" />
      </AppShell>
    );
  }

  const missing = positions.filter((p) => !selections[p.id]);
  const filled = positions.length - missing.length;

  function review() {
    if (missing.length > 0) {
      setShowMissing(true);
      sectionRefs.current[missing[0].id]?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setConfirming(true);
  }

  // Next menyimpan halaman ini tersembunyi di DOM setelah pindah, jadi pilihan dikosongkan dulu (VOT-FR-08).
  function goToDone() {
    setConfirming(false);
    setSubmitting(false);
    setSubmitError(null);
    setSelections({});
    setPositions(null);
    router.replace("/selesai");
  }

  async function submit() {
    if (!election) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitBallot(election.id, selections);
      goToDone();
    } catch (e) {
      setConfirming(false);
      setSubmitting(false);
      if (e instanceof VotingError) {
        if (e.code === "ALREADY_VOTED") {
          goToDone();
          return;
        }
        if (e.code === "AUTH") {
          router.replace("/");
          return;
        }
        if (e.code === "NETWORK") {
          setSubmitError("network");
          return;
        }
        setSubmitError(e.message);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setSubmitError("network");
      }
    }
  }

  // VOT-FR-07: setelah timeout, kirim ulang hanya dibuka bila database memastikan
  // periode masih OPEN dan pemilih belum memilih. Pemeriksaan gagal = tetap di layar ini.
  async function checkStatus() {
    setChecking(true);
    setCheckFailed(false);
    try {
      const result = await getVoterStatus(election?.id);
      if (result.participant?.status === "VOTED") {
        goToDone();
      } else if (result.election?.status === "OPEN" && result.participant?.status === "BELUM_MEMILIH") {
        setSubmitError(null);
      } else {
        router.replace("/");
      }
    } catch (e) {
      if (e instanceof VotingError && e.code === "AUTH") router.replace("/");
      else setCheckFailed(true);
    }
    setChecking(false);
  }

  if (submitError === "network") {
    return (
      <AppShell status={election.status} onSignOut={logout}>
        <PageIntro eyebrow={election.name} title="Koneksi terputus">
          Kami belum bisa memastikan apakah suaramu sudah masuk atau belum.
        </PageIntro>
        {checkFailed && (
          <Banner tone="error">Status belum bisa diperiksa. Cek sinyal internetmu lalu coba lagi.</Banner>
        )}
        <Card accent className="flex flex-col gap-5">
          <div className="flex items-start gap-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-header text-gold-ink" aria-hidden>
              <Info className="size-[18px]" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <CardTitle>Cek status suaramu dulu</CardTitle>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">
                Klik tombol di bawah agar sistem mengecek apakah pilihanmu tadi sudah tersimpan.
              </p>
            </div>
          </div>
          <Button onClick={checkStatus} loading={checking}>
            Periksa status suara
          </Button>
        </Card>
      </AppShell>
    );
  }

  const chosen = positions.map((p) => ({
    position: p,
    candidate: p.candidates.find((c) => c.id === selections[p.id]),
  }));

  return (
    <AppShell
      status={election.status}
      onSignOut={logout}
      bottomBar={
        <section
          aria-label="Ringkasan pilihan"
          className="sticky bottom-0 z-10 border-t border-line bg-surface/95 backdrop-blur-xs"
        >
          <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4 px-5 py-4 sm:px-6">
            <div>
              <p className="text-sm font-bold text-ink tabular-nums">
                {filled} dari {positions.length} jabatan
              </p>
              <p className="text-xs text-ink-3">Sudah dipilih</p>
            </div>
            <Button onClick={review}>Tinjau pilihan</Button>
          </div>
        </section>
      }
    >
      <PageIntro eyebrow={`${election.name} · ${positions.length} jabatan`} title="Surat suara">
        Pilih 1 kandidat untuk setiap jabatan, lalu klik Tinjau pilihan di bagian bawah.
      </PageIntro>

      {participant && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface px-4 py-3 text-xs">
          <div className="min-w-0">
            <span className="font-bold text-ink">{participant.fullName}</span>
            <span className="mx-1.5 text-ink-3">·</span>
            <span className="font-bold text-ink-2 tabular-nums">{participant.nim}</span>
            {participant.studyProgram && (
              <>
                <span className="mx-1.5 text-ink-3">·</span>
                <span className="text-ink-2">{participant.studyProgram}</span>
              </>
            )}
          </div>
          <span className="font-bold text-open-text">Terdaftar DPT</span>
        </div>
      )}

      {submitError ? (
        <Banner tone="error">{submitError}</Banner>
      ) : showMissing && missing.length > 0 ? (
        <Banner tone="error">Kamu belum memilih kandidat untuk: {missing.map((p) => p.name).join(", ")}.</Banner>
      ) : (
        <Banner>Pilihanmu rahasia dan tidak bisa diubah setelah dikirim.</Banner>
      )}

      {positions.map((pos, index) => {
        const isMissing = showMissing && !selections[pos.id];
        return (
          <section
            key={pos.id}
            ref={(el) => {
              sectionRefs.current[pos.id] = el;
            }}
            aria-labelledby={`jabatan-${pos.id}`}
            className={`paper-card flex flex-col gap-4 rounded-card border bg-surface p-6 ${
              isMissing ? "border-danger" : "border-line"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-header font-serif text-xs font-bold tabular-nums text-gold-ink">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2 id={`jabatan-${pos.id}`} className="min-w-0 font-serif text-lg font-bold text-ink wrap-anywhere">
                  {pos.name}
                </h2>
              </div>
              <span
                className={`shrink-0 text-xs tabular-nums ${
                  isMissing ? "font-bold text-danger" : selections[pos.id] ? "font-bold text-open-text" : "text-ink-3"
                }`}
              >
                {isMissing ? "Belum dipilih" : selections[pos.id] ? "Sudah dipilih" : `${pos.candidates.length} kandidat`}
              </span>
            </div>
            <div role="radiogroup" aria-labelledby={`jabatan-${pos.id}`} className="flex flex-col gap-3">
              {pos.candidates.map((c) => (
                <CandidateCard
                  key={c.id}
                  candidate={c}
                  name={pos.id}
                  selected={selections[pos.id] === c.id}
                  onSelect={() => setSelections({ ...selections, [pos.id]: c.id })}
                />
              ))}
            </div>
          </section>
        );
      })}

      <dialog
        ref={dialogRef}
        aria-labelledby="konfirmasi-judul"
        onCancel={(e) => {
          if (submitting) e.preventDefault();
        }}
        onClose={() => setConfirming(false)}
        className="dialog-card m-auto w-[calc(100%-2.5rem)] max-w-md flex-col gap-5 rounded-card border border-line bg-surface p-6 text-ink backdrop:bg-ink/35 open:flex"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-header text-gold-ink" aria-hidden>
              <CircleCheck className="size-[18px]" strokeWidth={1.75} />
            </span>
            <div>
              <h2 id="konfirmasi-judul" className="font-serif text-xl font-bold leading-snug">
                Yakin dengan pilihanmu?
              </h2>
              <p className="text-xs text-ink-2">Cek lagi sebelum suaramu dikirim</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={submitting}
            aria-label="Tutup"
            className="grid size-8 shrink-0 place-items-center rounded-control text-ink-2 transition-colors hover:bg-sunken hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.75} aria-hidden />
          </button>
        </div>

        <ul className="divide-y divide-line rounded-control border border-line bg-canvas/80 px-4">
          {chosen.map(({ position, candidate }) => (
            <li key={position.id} className="py-3">
              <p className="text-xs text-ink-3">{position.name}</p>
              <p className="mt-0.5 text-sm font-bold text-ink tabular-nums wrap-anywhere">
                {candidate?.number !== null && candidate?.number !== undefined
                  ? `${String(candidate.number).padStart(2, "0")} · `
                  : ""}
                {candidate?.name}
              </p>
            </li>
          ))}
        </ul>

        <Banner>Setelah dikirim, pilihan tidak bisa diganti lagi.</Banner>

        <div className="flex gap-2.5">
          <Button variant="secondary" className="flex-1" disabled={submitting} onClick={() => setConfirming(false)}>
            Ubah pilihan
          </Button>
          <Button className="flex-1" loading={submitting} onClick={submit}>
            {submitting ? "Mengirim" : "Kirim suara"}
          </Button>
        </div>
      </dialog>
    </AppShell>
  );
}
