"use client";

import { useEffect, useRef, useState } from "react";

type ParticipantStatus = "PENDING" | "VALIDATED" | "VOTED";
type ElectionStatus = "DRAFT" | "OPEN" | "CLOSED" | "LOCKED";
type ParticipantFilter = "ALL" | ParticipantStatus;
type ParticipantSort = "nim" | "name";

export type ParticipantRecord = {
  id: string;
  name: string;
  email: string;
  nim: string;
  status: ParticipantStatus;
  electionName: string | null;
  electionStatus: ElectionStatus | null;
  validatedAt: string | null;
  votedAt: string | null;
  validatorName: string | null;
};

const statusStyles: Record<ParticipantStatus, string> = {
  PENDING: "border-[#c9c9c9] bg-[#f5f5f5] text-[#444]",
  VALIDATED: "border-[#c9c9c9] bg-white text-[#333]",
  VOTED: "border-[#c9c9c9] bg-[#ededed] text-[#444]",
};

function formatDate(value: string | null) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
    timeZoneName: "short",
  }).format(date);
}

function getPeriod(participant: ParticipantRecord) {
  if (!participant.electionName) return "—";

  return `${participant.electionName}${
    participant.electionStatus ? ` · ${participant.electionStatus}` : ""
  }`;
}

function ParticipantDetails({
  participant,
  onClose,
  onRequestVerification,
  verificationNotice,
}: {
  participant: ParticipantRecord;
  onClose: () => void;
  onRequestVerification: () => void;
  verificationNotice: string | null;
}) {
  return (
    <section
      aria-labelledby="participant-detail-title"
      className="border border-[#c9c9c9] bg-white p-4 sm:p-[17px]"
    >
      <div className="flex items-start justify-between gap-4">
        <h2
          id="participant-detail-title"
          className="text-[16px] font-semibold leading-6"
        >
          Detail partisipan
        </h2>
        <span
          className={`shrink-0 border px-2 py-0.5 text-[9px] font-semibold ${statusStyles[participant.status]}`}
        >
          {participant.status}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-2.5">
        <div
          aria-hidden
          className="flex size-[34px] shrink-0 items-center justify-center border border-[#c9c9c9] bg-[#ededed] text-[13px] font-semibold"
        >
          {participant.name.trim().charAt(0).toUpperCase() || "?"}
        </div>
        <div>
          <h3 className="text-[15px] font-semibold leading-5">
            {participant.name}
          </h3>
          <p className="text-[10px]">NIM {participant.nim}</p>
        </div>
      </div>

      <dl className="mt-4 space-y-2.5 text-[10px]">
        <div>
          <dt className="text-[9px] text-[#777]">Email</dt>
          <dd className="mt-0.5 break-all">{participant.email}</dd>
        </div>
        <div>
          <dt className="text-[9px] text-[#777]">Periode</dt>
          <dd className="mt-0.5">{getPeriod(participant)}</dd>
        </div>
        <div>
          <dt className="text-[9px] text-[#777]">Status memilih</dt>
          <dd className="mt-0.5">
            {participant.votedAt ? "Sudah memilih" : "Belum memilih"}
          </dd>
        </div>
        <div>
          <dt className="text-[9px] text-[#777]">Waktu verifikasi</dt>
          <dd className="mt-0.5">{formatDate(participant.validatedAt)}</dd>
        </div>
        <div>
          <dt className="text-[9px] text-[#777]">Validator</dt>
          <dd className="mt-0.5">{participant.validatorName || "—"}</dd>
        </div>
      </dl>

      <div className="mt-4 bg-[#f2f2f2] px-3 py-3 text-[10px] leading-[1.45]">
        <p className="font-semibold">Periksa sebelum memverifikasi</p>
        <p className="mt-1.5">
          Cocokkan identitas fisik dan kelayakan partisipan sesuai SOP KMK.
          Login tidak membuktikan kehadiran atau keanggotaan.
        </p>
      </div>

      {verificationNotice && (
        <p
          role="status"
          className="mt-3 border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-2 text-[9px] leading-4 text-[#555]"
        >
          {verificationNotice}
        </p>
      )}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-8 border border-[#333] px-3 text-[10px] font-medium hover:bg-[#f4f4f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
        >
          Tutup
        </button>
        <button
          type="button"
          disabled={participant.status !== "PENDING"}
          onClick={onRequestVerification}
          aria-label={
            participant.status === "PENDING"
              ? "Verifikasi"
              : "Partisipan sudah diverifikasi"
          }
          className="min-h-8 flex-1 bg-[#202020] px-3 text-[10px] font-semibold text-white enabled:hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-60"
        >
          Verifikasi
        </button>
      </div>

      <p className="mt-3 text-[8px] text-[#777]">
        Menutup detail tidak mengubah status {participant.status}.
      </p>
    </section>
  );
}

function VerificationConfirmation({
  participant,
  onCancel,
  onConfirm,
}: {
  participant: ParticipantRecord;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="verification-confirmation-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[672px] overflow-y-auto border border-[#292929] bg-white p-6 text-[#303030] shadow-xl backdrop:bg-black/40 sm:p-9"
    >
      <h2
        id="verification-confirmation-title"
        className="text-[22px] font-semibold leading-7 sm:text-[28px] sm:leading-9"
      >
        Verifikasi partisipan ini?
      </h2>
      <p className="mt-2 text-[13px] leading-5">
        Pastikan identitas partisipan dan periode berikut sudah sesuai.
      </p>

      <section
        aria-label="Ringkasan partisipan yang akan diverifikasi"
        className="mt-7 border border-[#c9c9c9] bg-[#f2f2f2] px-5 py-4"
      >
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-[18px] font-semibold">{participant.name}</h3>
          <span
            className={`shrink-0 border px-2 py-1 text-[10px] font-semibold ${statusStyles[participant.status]}`}
          >
            {participant.status}
          </span>
        </div>
        <p className="mt-2 text-[13px]">NIM {participant.nim}</p>
        <p className="mt-3 break-all text-[12px]">{participant.email}</p>
        <p className="mt-3 text-[14px] font-semibold">
          {getPeriod(participant)}
        </p>
      </section>

      <p className="mt-7 text-[14px] font-semibold leading-6">
        Dengan melanjutkan, saya menyatakan telah memeriksa identitas fisik dan
        kelayakan partisipan sesuai SOP KMK.
      </p>
      <p className="mt-3 text-[12px] leading-5 text-[#777]">
        Pratinjau ini belum terhubung ke backend. Status tidak akan disimpan
        atau diubah.
      </p>

      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="min-h-12 flex-1 border border-[#333] px-4 text-[13px] font-medium hover:bg-[#f4f4f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="min-h-12 flex-1 bg-[#202020] px-4 text-[13px] font-semibold text-white hover:bg-[#383838] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
        >
          Ya, Verifikasi
        </button>
      </div>
    </dialog>
  );
}

export function ParticipantsTable({
  participants,
  isLoading = false,
}: {
  participants: ParticipantRecord[];
  isLoading?: boolean;
}) {
  const [selectedParticipant, setSelectedParticipant] =
    useState<ParticipantRecord | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ParticipantFilter>("ALL");
  const [sort, setSort] = useState<ParticipantSort>("nim");
  const [confirming, setConfirming] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(
    null
  );
  const normalizedSearch = search.trim().toLocaleLowerCase();

  const visibleParticipants = participants
    .filter((participant) => {
      const matchesSearch =
        !normalizedSearch ||
        participant.name.toLocaleLowerCase().includes(normalizedSearch) ||
        participant.email.toLocaleLowerCase().includes(normalizedSearch) ||
        participant.nim.includes(normalizedSearch);
      const matchesFilter =
        filter === "ALL" || participant.status === filter;

      return matchesSearch && matchesFilter;
    })
    .sort((left, right) =>
      sort === "nim"
        ? left.nim.localeCompare(right.nim)
        : left.name.localeCompare(right.name)
    );

  function selectParticipant(participant: ParticipantRecord) {
    setSelectedParticipant(participant);
    setConfirming(false);
    setVerificationNotice(null);
  }

  function closeDetails() {
    setSelectedParticipant(null);
    setConfirming(false);
    setVerificationNotice(null);
  }

  if (isLoading) {
    return (
      <section
        aria-labelledby="participants-loading-title"
        aria-busy="true"
        className="mt-4 min-h-[260px] border border-[#d5d5d5] bg-white p-4 sm:p-6"
      >
        <h2
          id="participants-loading-title"
          className="text-[17px] font-semibold leading-6"
        >
          Memuat data
        </h2>
        <p className="mt-1 text-[12px] text-[#777]">Daftar / tabel</p>

        <div
          role="status"
          aria-live="polite"
          className="mt-4 border border-[#d5d5d5] bg-[#f2f2f2] p-4 sm:p-5"
        >
          <p className="text-[15px] font-semibold">Memuat partisipan...</p>
          <p className="mt-3 text-[12px] leading-5 sm:text-[13px]">
            Mohon tunggu. Pencarian dan tindakan belum tersedia.
          </p>
          <div
            aria-hidden="true"
            className="mt-3 space-y-2.5"
          >
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="grid grid-cols-[minmax(0,1fr)_72px] gap-3"
              >
                <div className="h-4 animate-pulse bg-[#d4d4d4]" />
                <div className="h-4 animate-pulse bg-[#d4d4d4]" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (participants.length === 0) {
    return (
      <section
        aria-labelledby="participants-empty-title"
        className="mt-4 min-h-[260px] border border-[#d5d5d5] bg-white p-4 sm:p-6"
      >
        <h2
          id="participants-empty-title"
          className="text-[17px] font-semibold leading-6"
        >
          Data masih kosong
        </h2>
        <p className="mt-1 text-[12px] text-[#777]">Daftar / area isi</p>

        <div className="mt-4 border border-[#d5d5d5] bg-[#f2f2f2] p-4 sm:p-5">
          <h3 className="text-[15px] font-semibold">
            Belum ada partisipan tercatat
          </h3>
          <p className="mt-3 text-[12px] leading-5 sm:text-[13px]">
            Partisipan akan tercatat setelah login pada periode OPEN. Tidak ada
            penambahan manual.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 min-h-10 border border-[#333] bg-white px-4 text-[13px] font-semibold hover:bg-[#e9e9e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
          >
            Muat ulang
          </button>
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="participant-list-title" className="text-[12px] font-semibold">
            Daftar Partisipan
          </h2>
          <span className="text-[8px] text-[#777]">
            {participants.length} tercatat
          </span>
        </div>

        <label className="sr-only" htmlFor="participant-search">
          Cari email, NIM, atau nama tampilan
        </label>
        <input
          id="participant-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari email, NIM, atau nama tampilan"
          className="mt-2 h-[30px] w-full border border-[#d5d5d5] bg-white px-2 text-[9px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#202020]"
        />

        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="sr-only" htmlFor="participant-filter">
            Filter status
          </label>
          <select
            id="participant-filter"
            value={filter}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (
                value === "ALL" ||
                value === "PENDING" ||
                value === "VALIDATED" ||
                value === "VOTED"
              ) {
                setFilter(value);
              }
            }}
            className="h-[28px] min-w-0 border border-[#d5d5d5] bg-white px-2 text-[8px]"
          >
            <option value="ALL">Filter: Semua</option>
            <option value="PENDING">Belum diverifikasi</option>
            <option value="VALIDATED">Tervalidasi</option>
            <option value="VOTED">Sudah memilih</option>
          </select>
          <label className="sr-only" htmlFor="participant-sort">
            Urutkan partisipan
          </label>
          <select
            id="participant-sort"
            value={sort}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value === "nim" || value === "name") setSort(value);
            }}
            className="h-[28px] min-w-0 border border-[#d5d5d5] bg-white px-2 text-[8px]"
          >
            <option value="nim">NIM menaik</option>
            <option value="name">Nama A–Z</option>
          </select>
        </div>

        <div
          className={
            selectedParticipant
              ? "mt-3 grid gap-4 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
              : "mt-3 grid grid-cols-1"
          }
        >
          <section aria-label="Daftar partisipan" className="min-w-0">
            <div className="divide-y divide-[#dedede] border border-[#dedede]">
              {visibleParticipants.length > 0 ? (
                visibleParticipants.map((participant) => {
                  const isSelected =
                    selectedParticipant?.id === participant.id;

                  return (
                    <button
                      key={participant.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => selectParticipant(participant)}
                      className={`flex min-h-[48px] w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition-colors hover:bg-[#f5f5f5] focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[#202020] ${
                        isSelected ? "bg-[#ededed]" : "bg-white"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[9px] font-semibold">
                          {participant.name} · {participant.nim}
                        </span>
                        <span className="mt-0.5 block truncate text-[8px] text-[#777]">
                          {participant.email}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 border px-1.5 py-1 text-[7px] font-semibold ${statusStyles[participant.status]}`}
                      >
                        {participant.status}
                      </span>
                    </button>
                  );
                })
              ) : (
                <p className="px-3 py-8 text-center text-[9px] text-[#777]">
                  {participants.length === 0
                    ? "Dataset belum tersedia."
                    : "Tidak ada partisipan yang sesuai."}
                </p>
              )}
            </div>

            <p className="mt-2 text-[8px] leading-4 text-[#777]">
              {selectedParticipant
                ? `${selectedParticipant.name} dipilih. Pencarian dan filter tetap tersimpan saat detail ditutup.`
                : `${visibleParticipants.length} dari ${participants.length} partisipan`}
            </p>
          </section>

          {selectedParticipant && (
            <div className="min-w-0">
              <ParticipantDetails
                participant={selectedParticipant}
                onClose={closeDetails}
                onRequestVerification={() => {
                  setVerificationNotice(null);
                  setConfirming(true);
                }}
                verificationNotice={verificationNotice}
              />
            </div>
          )}
        </div>
      </div>

      {selectedParticipant && confirming && (
        <VerificationConfirmation
          participant={selectedParticipant}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            setVerificationNotice(
              "Integrasi verifikasi belum tersedia. Status partisipan tidak diubah."
            );
          }}
        />
      )}
    </>
  );
}
