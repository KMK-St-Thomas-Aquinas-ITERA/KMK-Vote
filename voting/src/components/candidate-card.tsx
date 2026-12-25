"use client";

import { useState } from "react";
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
      className={`rounded-control border p-4 transition-colors ${selected ? "border-brand bg-brand-soft/60" : "border-transparent bg-canvas"}`}
    >
      <label htmlFor={inputId} className="flex cursor-pointer items-center gap-4">
        {candidate.photoUrl && !photoFailed ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL publik dari Supabase Storage candidate-photos
          <img
            src={candidate.photoUrl}
            alt=""
            onError={() => setPhotoFailed(true)}
            className="h-[72px] w-16 shrink-0 rounded-control object-cover"
          />
        ) : (
          <span className="grid h-[72px] w-16 shrink-0 place-items-center rounded-control bg-sunken font-serif text-lg text-brand" aria-hidden>
            {initials(candidate.name)}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 wrap-anywhere">
          {candidate.number !== null && (
            <span className="text-xs text-ink-2">NOMOR {String(candidate.number).padStart(2, "0")}</span>
          )}
          <span className="text-sm font-semibold text-ink">{candidate.name}</span>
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
          className={`grid size-[22px] shrink-0 place-items-center rounded-full border-[1.5px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand ${selected ? "border-brand bg-brand" : "border-line-strong bg-surface"}`}
          aria-hidden
        >
          {selected && <span className="size-2 rounded-full bg-surface" />}
        </span>
      </label>

      {hasDetails && (
        <>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="mt-2 ml-20 text-xs font-semibold text-brand hover:underline"
          >
            {open ? "Tutup visi & misi" : "Lihat visi & misi →"}
          </button>
          {open && (
            <div className="mt-3 ml-20 flex flex-col gap-2 text-xs leading-relaxed text-ink wrap-anywhere">
              {candidate.vision && (
                <p>
                  <span className="font-semibold">Visi. </span>
                  {candidate.vision}
                </p>
              )}
              {candidate.missions.length > 0 && (
                <ul className="list-disc space-y-1 pl-4 text-ink-2">
                  {candidate.missions.map((m, idx) => (
                    <li key={`${candidate.id}-m-${idx}`}>{m}</li>
                  ))}
                </ul>
              )}
              {candidate.workProgram && (
                <p className="text-ink-2">
                  <span className="font-semibold text-ink">Program kerja. </span>
                  {candidate.workProgram}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
