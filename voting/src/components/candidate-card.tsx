"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { Candidate } from "@/lib/voting/types";

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function CandidateCard({
  candidate,
  selected,
  onToggle,
}: {
  candidate: Candidate;
  selected: boolean;
  onToggle: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const hasDetails = Boolean(candidate.vision || candidate.missions.length > 0 || candidate.workProgram);

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-card transition-[background-color,border-color] duration-150 ${
        selected
          ? "border-2 border-ink bg-brand-soft"
          : "border-[1.5px] border-line bg-surface hover:border-ink/40 hover:bg-surface-warm/60"
      }`}
    >
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onToggle}
        className="flex w-full cursor-pointer flex-col text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-coral-ink"
      >
        {/* Area foto / avatar atas dengan nomor urut & indikator pilih */}
        <div
          className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden ${
            selected ? "bg-header/75" : "bg-surface-warm"
          }`}
        >
          {candidate.photoUrl && !photoFailed ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL publik dari Supabase Storage candidate-photos
            <img
              src={candidate.photoUrl}
              alt=""
              onError={() => setPhotoFailed(true)}
              className="size-full object-cover object-top"
            />
          ) : (
            <span
              className={`grid size-20 place-items-center rounded-full font-mono text-xl font-semibold ${
                selected ? "bg-ink text-canvas" : "border border-line bg-surface text-gold-ink"
              }`}
              aria-hidden
            >
              {initials(candidate.name)}
            </span>
          )}

          {candidate.number !== null && (
            <span className="absolute top-3 left-3 rounded-tag border border-line bg-surface/95 px-2.5 py-0.5 font-mono text-xs font-semibold text-ink tabular-nums">
              {String(candidate.number).padStart(2, "0")}
            </span>
          )}

          <span
            className={`absolute top-3 right-3 grid size-6 place-items-center rounded-full border-2 transition-colors ${
              selected ? "border-ink bg-ink text-canvas" : "border-line bg-surface/95 text-transparent"
            }`}
            aria-hidden
          >
            <Check className="size-3.5" strokeWidth={2.5} />
          </span>
        </div>

        {/* Nama & prodi kandidat */}
        <div className="flex flex-col gap-1 p-4 wrap-anywhere">
          <span className="text-base font-semibold leading-snug text-ink">{candidate.name}</span>
          {candidate.profile && <span className="text-xs leading-relaxed text-ink-2">{candidate.profile}</span>}
        </div>
      </button>

      {hasDetails && (
        <div className="border-t border-line/80 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-2 transition-colors hover:text-ink"
          >
            <span>{open ? "Tutup visi & misi" : "Lihat visi & misi"}</span>
            <ChevronDown
              className={`size-3.5 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
              strokeWidth={1.75}
              aria-hidden
            />
          </button>
          {open && (
            <div className="mt-3 flex flex-col gap-2.5 pb-1 text-xs leading-relaxed text-ink wrap-anywhere">
              {candidate.vision && (
                <p>
                  <span className="font-semibold text-ink">Visi: </span>
                  <span className="text-ink-2">{candidate.vision}</span>
                </p>
              )}
              {candidate.missions.length > 0 && (
                <div>
                  <p className="font-semibold text-ink">Misi</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-2">
                    {candidate.missions.map((m, idx) => (
                      <li key={`${candidate.id}-m-${idx}`}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
              {candidate.workProgram && (
                <p>
                  <span className="font-semibold text-ink">Program kerja: </span>
                  <span className="text-ink-2">{candidate.workProgram}</span>
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
