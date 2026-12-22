"use client";

import { useEffect, useRef, useState } from "react";

type ParticipantStatus = "PENDING" | "VALIDATED" | "VOTED";
type ElectionStatus = "DRAFT" | "OPEN" | "CLOSED" | "LOCKED";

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
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const period =
    participant.electionName &&
    `${participant.electionName}${
      participant.electionStatus ? ` · ${participant.electionStatus}` : ""
    }`;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="participant-detail-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[604px] overflow-y-auto border border-[#c9c9c9] bg-white p-5 text-[#303030] shadow-xl backdrop:bg-black/40 sm:p-[21px]"
    >
      <div className="flex items-start justify-between gap-4">
        <h2
          id="participant-detail-title"
          className="text-[18px] font-semibold leading-6"
        >
          Detail partisipan
        </h2>
        <span
          className={`shrink-0 border px-2 py-0.5 text-[9px] font-semibold ${statusStyles[participant.status]}`}
        >
          {participant.status}
        </span>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <div
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center border border-[#c9c9c9] bg-[#ededed] text-[14px] font-semibold"
        >
          {participant.name.trim().charAt(0).toUpperCase() || "?"}
        </div>
        <div>
          <h3 className="text-[18px] font-semibold leading-6">
            {participant.name}
          </h3>
          <p className="text-[12px]">NIM {participant.nim}</p>
        </div>
      </div>

      <dl className="mt-5 space-y-3 text-[12px]">
        <div>
          <dt className="text-[10px] text-[#777]">Email</dt>
          <dd className="mt-0.5 break-all">{participant.email}</dd>
        </div>
        <div>
          <dt className="text-[10px] text-[#777]">Periode</dt>
          <dd className="mt-0.5">{period || "—"}</dd>
        </div>
        <div>
          <dt className="text-[10px] text-[#777]">Status memilih</dt>
          <dd className="mt-0.5">
            {participant.votedAt ? "Sudah memilih" : "Belum memilih"}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] text-[#777]">Waktu verifikasi</dt>
          <dd className="mt-0.5">{formatDate(participant.validatedAt)}</dd>
        </div>
        <div>
          <dt className="text-[10px] text-[#777]">Validator</dt>
          <dd className="mt-0.5">{participant.validatorName || "—"}</dd>
        </div>
      </dl>

      <div className="mt-5 bg-[#f2f2f2] px-4 py-3.5 text-[11px] leading-[1.45]">
        <p className="font-semibold">Periksa sebelum memverifikasi</p>
        <p className="mt-2">
          Cocokkan identitas fisik dan kelayakan partisipan sesuai SOP KMK.
          Login tidak membuktikan kehadiran atau keanggotaan.
        </p>
      </div>

      {verificationNotice && (
        <p
          role="status"
          className="mt-3 border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-2 text-[10px] leading-4 text-[#555]"
        >
          {verificationNotice}
        </p>
      )}

      <div className="mt-5 flex gap-2.5">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="min-h-9 border border-[#333] px-4 text-[11px] font-medium hover:bg-[#f4f4f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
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
          className="min-h-9 flex-1 bg-[#202020] px-4 text-[11px] font-semibold text-white enabled:hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-60"
        >
          Verifikasi
        </button>
      </div>

      <p className="mt-4 text-[9px] text-[#777]">
        Menutup detail tidak mengubah status {participant.status}.
      </p>
    </dialog>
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

  const period =
    participant.electionName &&
    `${participant.electionName}${
      participant.electionStatus ? ` · ${participant.electionStatus}` : ""
    }`;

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
        <p className="mt-3 text-[14px] font-semibold">{period || "—"}</p>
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
}: {
  participants: ParticipantRecord[];
}) {
  const [selectedParticipant, setSelectedParticipant] =
    useState<ParticipantRecord | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(
    null
  );

  function openDetails(participant: ParticipantRecord) {
    setSelectedParticipant(participant);
    setConfirming(false);
    setVerificationNotice(null);
  }

  function closeDetails() {
    setSelectedParticipant(null);
    setConfirming(false);
    setVerificationNotice(null);
  }

  return (
    <>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="h-[26px] border border-[#d5d5d5] bg-[#ededed] text-[8px] font-semibold">
              <th scope="col" className="px-2">
                Nama / email
              </th>
              <th scope="col" className="px-2">
                NIM
              </th>
              <th scope="col" className="px-2">
                Status
              </th>
              <th scope="col" className="px-2">
                Waktu verifikasi / Validator
              </th>
              <th scope="col" className="px-2">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {participants.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="h-[110px] border-b border-[#e5e5e5] px-4 text-center text-[10px] text-[#777]"
                >
                  Dataset belum tersedia. Daftar partisipan akan muncul di sini
                  setelah data asli terhubung.
                </td>
              </tr>
            ) : (
              participants.map((participant) => (
                <tr
                  key={participant.id}
                  onClick={() => openDetails(participant)}
                  className="h-[40px] cursor-pointer border-b border-[#e5e5e5] text-[9px] hover:bg-[#fafafa] focus-within:bg-[#f7f7f7]"
                >
                  <td className="px-2 py-1">
                    <p className="font-semibold">{participant.name}</p>
                    <p className="text-[8px] text-[#777]">
                      {participant.email}
                    </p>
                  </td>
                  <td className="px-2">{participant.nim}</td>
                  <td className="px-2">
                    <span
                      className={`inline-flex border px-1.5 py-0.5 text-[7px] font-semibold ${statusStyles[participant.status]}`}
                    >
                      {participant.status}
                    </span>
                    {participant.status === "VALIDATED" &&
                      !participant.votedAt && (
                        <p className="mt-0.5 text-[7px] text-[#777]">
                          Belum memilih
                        </p>
                      )}
                  </td>
                  <td className="px-2 py-1">
                    <p>{formatDate(participant.validatedAt)}</p>
                    <p className="text-[8px] text-[#777]">
                      {participant.validatorName || "—"}
                    </p>
                  </td>
                  <td className="px-2">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        openDetails(participant);
                      }}
                      className="border border-[#777] px-2.5 py-1.5 text-[8px] hover:bg-[#f4f4f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
                    >
                      Lihat Detail
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedParticipant && !confirming && (
        <ParticipantDetails
          participant={selectedParticipant}
          onClose={closeDetails}
          onRequestVerification={() => {
            setVerificationNotice(null);
            setConfirming(true);
          }}
          verificationNotice={verificationNotice}
        />
      )}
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
