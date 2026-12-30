"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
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
  name,
  selected,
  onSelect,
}: {
  candidate: Candidate;
  /** nama grup radio (id jabatan) */
  name: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const inputId = `${name}-${candidate.id}`;
  const hasDetails = Boolean(candidate.vision || candidate.missions.length > 0 || candidate.workProgram);

  return (
    <div
      className={`rounded-control border p-4 transition-[background-color,border-color,box-shadow] duration-150 ${
        selected
          ? "border-coral-ink bg-brand-soft shadow-xs"
          : "border-line bg-surface hover:border-line-strong hover:bg-canvas/70"
      }`}
    >
      <label htmlFor={inputId} className="flex cursor-pointer items-center gap-4">
        {candidate.photoUrl && !photoFailed ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL publik dari Supabase Storage candidate-photos
          <img
            src={candidate.photoUrl}
            alt=""
            onError={() => setPhotoFailed(true)}
            className="h-[72px] w-16 shrink-0 rounded-tag object-cover"
          />
        ) : (
          <span
            className="grid h-[72px] w-16 shrink-0 place-items-center rounded-tag bg-header font-serif text-lg font-bold text-gold-ink"
            aria-hidden
          >
            {initials(candidate.name)}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
          {candidate.number !== null && (
            <span className="inline-flex w-fit items-center rounded-tag bg-header px-2 py-0.5 text-[11px] font-bold text-gold-ink tabular-nums">
              Nomor {String(candidate.number).padStart(2, "0")}
            </span>
          )}
          <span className="font-serif text-base font-bold leading-snug text-ink">{candidate.name}</span>
          {candidate.profile && <span className="text-xs leading-relaxed text-ink-2">{candidate.profile}</span>}
        </span>
        <input
          id={inputId}
          type="radio"
          name={name}
          checked={selected}
          onChange={onSelect}
          className="peer sr-only"
        />
        <span
          className={`grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-coral-ink ${
            selected ? "border-coral-ink bg-coral-ink" : "border-line-strong bg-surface"
          }`}
          aria-hidden
        >
          {selected && <span className="size-2 rounded-full bg-surface" />}
        </span>
      </label>

      {hasDetails && (
        <div className="mt-3 border-t border-line pt-2.5 pl-20">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-coral-ink hover:text-coral-hover"
          >
            <span>{open ? "Tutup visi & misi" : "Baca visi & misi"}</span>
            <ChevronDown
              className={`size-3.5 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
              strokeWidth={1.75}
              aria-hidden
            />
          </button>
          {open && (
            <div className="mt-3 flex flex-col gap-2.5 text-xs leading-relaxed text-ink wrap-anywhere">
              {candidate.vision && (
                <p>
                  <span className="font-bold text-ink">Visi: </span>
                  <span className="text-ink-2">{candidate.vision}</span>
                </p>
              )}
              {candidate.missions.length > 0 && (
                <div>
                  <p className="font-bold text-ink">Misi</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-2">
                    {candidate.missions.map((m, idx) => (
                      <li key={`${candidate.id}-m-${idx}`}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
              {candidate.workProgram && (
                <p>
                  <span className="font-bold text-ink">Program kerja: </span>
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
