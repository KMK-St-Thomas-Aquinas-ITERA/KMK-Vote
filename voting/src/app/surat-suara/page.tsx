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
      router.replace(participant?.status === "VOTED" ? "/selesai" : "/");
      return;
    }

    let active = true;
    getBallot(election.id)
      .then((loaded) => {
        if (!active) return;
        if (loaded.length === 0) {
          setBallotError("Surat suara belum tersedia. Coba lagi atau hubungi panitia.");
          return;
        }
        setBallotError(null);
        setPositions(loaded);
      })
      .catch(() => {
        if (active) setBallotError("Surat suara gagal dimuat. Periksa koneksimu lalu coba lagi.");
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
        <Spinner label="Membuka surat suara…" />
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
          router.replace("/masuk");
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
      if (e instanceof VotingError && e.code === "AUTH") router.replace("/masuk");
      else setCheckFailed(true);
    }
    setChecking(false);
  }

  if (submitError === "network") {
    return (
      <AppShell status={election.status} onSignOut={logout}>
        <PageIntro eyebrow={election.name.toUpperCase()} title="Koneksi terputus.">
          Belum pasti suaramu tersimpan.
        </PageIntro>
        {checkFailed && (
          <Banner tone="error">Status belum bisa diperiksa. Periksa koneksimu lalu coba lagi.</Banner>
        )}
        <Card className="flex flex-col gap-4">
          <CardTitle>Langkah berikutnya</CardTitle>
          <Info className="size-6 text-brand" strokeWidth={1.5} aria-hidden />
          <div className="flex flex-col gap-2">
            <p className="font-serif text-base">Periksa status dulu.</p>
            <p className="text-sm leading-relaxed text-ink-2">Jangan kirim ulang sebelum status diperiksa.</p>
          </div>
          <Button onClick={checkStatus} loading={checking}>
            Periksa status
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
        <section aria-label="Ringkasan pilihan" className="sticky bottom-0 z-10 border-t border-line bg-surface">
          <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 py-4">
            <div>
              <p className="text-sm font-semibold">
                {filled} dari {positions.length} jabatan
              </p>
              <p className="text-xs text-ink-2">sudah dipilih</p>
            </div>
            <Button onClick={review}>Tinjau pilihan</Button>
          </div>
        </section>
      }
    >
      <PageIntro eyebrow={`${election.name.toUpperCase()} · ${positions.length} JABATAN`} title="Surat suara">
        Pilih tepat satu kandidat untuk setiap jabatan.
      </PageIntro>

      {submitError ? (
        <Banner tone="error">{submitError}</Banner>
      ) : showMissing && missing.length > 0 ? (
        <Banner tone="error">{missing.map((p) => p.name).join(", ")} belum dipilih.</Banner>
      ) : (
        <Banner>Suara yang sudah dikirim tidak bisa diubah.</Banner>
      )}

      {positions.map((pos) => {
        const isMissing = showMissing && !selections[pos.id];
        return (
          <section
            key={pos.id}
            ref={(el) => {
              sectionRefs.current[pos.id] = el;
            }}
            aria-labelledby={`jabatan-${pos.id}`}
            className={`flex flex-col gap-3 rounded-card border bg-surface px-4 py-6 ${isMissing ? "border-danger" : "border-line"}`}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id={`jabatan-${pos.id}`} className="min-w-0 font-serif text-lg wrap-anywhere">
                {pos.name}
              </h2>
              <span className={`shrink-0 text-xs ${isMissing ? "font-semibold text-danger" : "text-ink-2"}`}>
                {isMissing ? "Belum dipilih" : selections[pos.id] ? "1 terpilih" : `${pos.candidates.length} kandidat`}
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
        className="m-auto w-[calc(100%-3rem)] max-w-sm flex-col gap-4 rounded-card border border-line bg-surface p-6 text-ink shadow-xl backdrop:bg-ink/30 open:flex"
      >
        <div className="flex items-start justify-between">
          <span className="grid size-10 place-items-center rounded-control bg-sunken">
            <CircleCheck className="size-5 text-brand" strokeWidth={1.5} aria-hidden />
          </span>
          <button
            onClick={() => setConfirming(false)}
            disabled={submitting}
            aria-label="Tutup"
            className="grid size-9 place-items-center rounded-control text-ink-2 hover:bg-sunken"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex flex-col gap-2">
          <h2 id="konfirmasi-judul" className="font-serif text-[22px]">
            Kirim suara sekarang?
          </h2>
          <p className="text-sm leading-relaxed text-ink-2">Periksa lagi sebelum dikirim.</p>
        </div>
        <ul className="divide-y divide-line rounded-control bg-canvas px-4">
          {chosen.map(({ position, candidate }) => (
            <li key={position.id} className="py-2.5">
              <p className="text-xs text-ink-2">{position.name}</p>
              <p className="text-sm font-semibold wrap-anywhere">
                {candidate?.number !== null && candidate?.number !== undefined
                  ? `${String(candidate.number).padStart(2, "0")} · `
                  : ""}
                {candidate?.name}
              </p>
            </li>
          ))}
        </ul>
        <Banner>Suara hanya bisa dikirim sekali.</Banner>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" disabled={submitting} onClick={() => setConfirming(false)}>
            Periksa lagi
          </Button>
          <Button className="flex-1" loading={submitting} onClick={submit}>
            {submitting ? "Mengirim…" : "Kirim suara"}
          </Button>
        </div>
      </dialog>
    </AppShell>
  );
}
