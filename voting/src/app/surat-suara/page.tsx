"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CandidateCard } from "@/components/candidate-card";
import { Banner, Button, Card, Mascot, PageIntro, Spinner } from "@/components/ui";
import { getBallot, getVoterStatus, submitBallot, VotingError } from "@/lib/voting/api";
import { useVoter } from "@/lib/voting/use-voter";
import type { Position, Selections } from "@/lib/voting/types";

export default function SuratSuaraPage() {
  const router = useRouter();
  const { data, error, reload, logout } = useVoter();
  const [positions, setPositions] = useState<Position[] | null>(null);
  const [ballotError, setBallotError] = useState<string | null>(null);
  const [selections, setSelections] = useState<Selections>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [showMissing, setShowMissing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<"network" | string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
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
        setStepIndex(0);
      })
      .catch(() => {
        if (active) setBallotError("Daftar kandidat gagal dimuat. Periksa koneksimu lalu coba lagi.");
      });

    return () => {
      active = false;
    };
  }, [data, election, participant, router]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirming && !dialog.open) dialog.showModal();
    if (!confirming && dialog.open) dialog.close();
  }, [confirming]);

  if (error) {
    return (
      <AppShell narrow>
        <Banner tone="error">{error}</Banner>
        <Button variant="secondary" onClick={reload}>
          Coba lagi
        </Button>
      </AppShell>
    );
  }

  if (ballotError && !positions) {
    return (
      <AppShell narrow status={election?.status} onSignOut={logout}>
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
      <AppShell narrow>
        <Spinner label="Membuka surat suara" />
      </AppShell>
    );
  }

  const safeStep = Math.min(stepIndex, positions.length - 1);
  const currentPos = positions[safeStep];
  const isFirstStep = safeStep === 0;
  const isLastStep = safeStep === positions.length - 1;
  const currentSelected = Boolean(selections[currentPos.id]);
  const missingIndex = positions.findIndex((p) => !selections[p.id]);
  const filled = positions.filter((p) => Boolean(selections[p.id])).length;

  function goToStep(next: number) {
    setShowMissing(false);
    setStepIndex(Math.max(0, Math.min(positions!.length - 1, next)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleNextOrReview() {
    if (!currentSelected) {
      setShowMissing(true);
      return;
    }
    if (!isLastStep) {
      goToStep(safeStep + 1);
      return;
    }
    if (missingIndex !== -1) {
      setShowMissing(true);
      setStepIndex(missingIndex);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setConfirming(true);
  }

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
      <AppShell narrow status={election.status} onSignOut={logout}>
        <div className="flex flex-col items-center gap-4 pt-4 text-center">
          <Mascot kind="waiting" size={140} />
          <PageIntro centered eyebrow={election.name} title="Koneksi terputus">
            Kami belum bisa memastikan apakah suaramu sudah masuk. Klik tombol di bawah untuk mengecek statusnya.
          </PageIntro>
        </div>
        {checkFailed && (
          <Banner tone="error">Status belum bisa diperiksa. Cek sinyal internetmu lalu coba lagi.</Banner>
        )}
        <Button onClick={checkStatus} loading={checking} className="w-full">
          Periksa status suara
        </Button>
      </AppShell>
    );
  }

  const chosen = positions.map((p) => ({
    position: p,
    candidate: p.candidates.find((c) => c.id === selections[p.id]),
  }));

  function toggleCandidate(positionId: string, candidateId: string) {
    setShowMissing(false);
    setSelections((prev) => {
      if (prev[positionId] === candidateId) {
        const next = { ...prev };
        delete next[positionId];
        return next;
      }
      return { ...prev, [positionId]: candidateId };
    });
  }

  return (
    <AppShell
      wide
      status={election.status}
      onSignOut={logout}
      progress={{ current: filled, total: positions.length }}
      bottomBar={
        <section
          aria-label="Navigasi surat suara"
          inert={!currentSelected || undefined}
          className={`fixed inset-x-0 bottom-0 z-20 border-t border-line bg-canvas/95 backdrop-blur-xs transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            currentSelected
              ? "translate-y-0 opacity-100"
              : "pointer-events-none translate-y-full opacity-0"
          }`}
        >
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <p className="text-xs font-medium text-ink-2">Pilihan tersimpan</p>
            <Button
              variant="primary"
              onClick={handleNextOrReview}
              tabIndex={currentSelected ? 0 : -1}
            >
              <span>{isLastStep ? "Tinjau pilihan" : "Lanjut"}</span>
              {!isLastStep && <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />}
            </Button>
          </div>
        </section>
      }
    >
      <div key={currentPos.id} className="sora-enter flex flex-col gap-6 pb-24">
        {!isFirstStep && (
          <button
            type="button"
            onClick={() => goToStep(safeStep - 1)}
            className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-tag px-2 py-1 -ml-2 text-xs font-medium text-ink-2 transition-colors hover:bg-surface-warm hover:text-ink"
          >
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
            <span>Kembali ke jabatan sebelumnya</span>
          </button>
        )}

        <PageIntro eyebrow={election.name} title={currentPos.name}>
          Pilih 1 kandidat untuk posisi ini — pilihanmu bersifat rahasia.
          {participant && (
            <>
              {" "}
              Kamu masuk sebagai <strong className="font-semibold text-ink">{participant.fullName}</strong> (
              {participant.studyProgram ? `${participant.studyProgram}, ` : ""}
              NIM <span className="font-mono tabular-nums">{participant.nim}</span>). Bukan kamu?{" "}
              <button
                type="button"
                onClick={logout}
                className="inline cursor-pointer font-medium text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:text-coral-ink hover:decoration-coral-ink"
              >
                Keluar Disini
              </button>
            </>
          )}
        </PageIntro>

        {submitError ? (
          <Banner tone="error">{submitError}</Banner>
        ) : showMissing && !currentSelected ? (
          <Banner tone="error">Pilih salah satu kandidat untuk {currentPos.name} terlebih dahulu.</Banner>
        ) : null}

        <section aria-label={currentPos.name}>
          <div
            role="radiogroup"
            aria-label={currentPos.name}
            className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2"
          >
            {currentPos.candidates.map((c) => (
              <CandidateCard
                key={c.id}
                candidate={c}
                selected={selections[currentPos.id] === c.id}
                onToggle={() => toggleCandidate(currentPos.id, c.id)}
              />
            ))}
          </div>
        </section>
      </div>

      {/* Dialog konfirmasi berbingkai tegas gaya Opelia */}
      <dialog
        ref={dialogRef}
        aria-labelledby="konfirmasi-judul"
        onCancel={(e) => {
          if (submitting) e.preventDefault();
        }}
        onClose={() => setConfirming(false)}
        className="dialog-card m-auto w-[calc(100%-2rem)] max-w-md flex-col gap-5 rounded-card border-2 border-ink bg-surface p-6 text-ink backdrop:bg-ink/40 open:flex"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-medium text-ink-3">KONFIRMASI SUARA</p>
            <h2 id="konfirmasi-judul" className="mt-1 text-xl font-semibold leading-snug">
              Periksa pilihanmu
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={submitting}
            aria-label="Tutup"
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-tag text-ink-2 transition-colors hover:bg-surface-warm hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.75} aria-hidden />
          </button>
        </div>

        <Card className="p-0">
          <ul className="divide-y divide-line px-4">
            {chosen.map(({ position, candidate }) => (
              <li key={position.id} className="py-3.5">
                <p className="font-mono text-[11px] text-ink-3">{position.name}</p>
                <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums wrap-anywhere">
                  {candidate?.number !== null && candidate?.number !== undefined
                    ? `${String(candidate.number).padStart(2, "0")} · `
                    : ""}
                  {candidate?.name}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <div className="flex flex-col gap-2.5">
          <Button variant="primary" className="w-full" loading={submitting} onClick={submit}>
            {!submitting && <Check className="size-4" strokeWidth={2.25} aria-hidden />}
            <span>{submitting ? "Mengirim suara..." : "Kirim suara"}</span>
          </Button>
          <Button variant="ghost" className="w-full" disabled={submitting} onClick={() => setConfirming(false)}>
            Ubah pilihan
          </Button>
          <p className="text-center text-xs text-ink-3">
            Setelah dikirim, pilihan tidak bisa diganti lagi.
          </p>
        </div>
      </dialog>
    </AppShell>
  );
}
