"use client";

import { useState } from "react";
import type { ParticipantRecord } from "../participants-table";

const pageSize = 6;

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

const timeFormatter = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

function formatVerificationDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { date: "—", time: "—" };

  return {
    date: dateFormatter.format(date),
    time: `${timeFormatter.format(date)} WIB`,
  };
}

export function VerificationHistoryTable({
  participants,
}: {
  participants: ParticipantRecord[];
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const normalizedSearch = search.trim().toLocaleLowerCase();

  const records = participants
    .filter((participant) => participant.validatedAt !== null)
    .filter((participant) => {
      return (
        !normalizedSearch ||
        participant.name.toLocaleLowerCase().includes(normalizedSearch) ||
        participant.email.toLocaleLowerCase().includes(normalizedSearch) ||
        participant.nim.includes(normalizedSearch) ||
        participant.validatorName
          ?.toLocaleLowerCase()
          .includes(normalizedSearch)
      );
    })
    .sort(
      (left, right) =>
        new Date(right.validatedAt ?? 0).getTime() -
        new Date(left.validatedAt ?? 0).getTime()
    );

  const pageCount = Math.ceil(records.length / pageSize);
  const currentPage = Math.min(page, Math.max(pageCount, 1));
  const start = (currentPage - 1) * pageSize;
  const pageRecords = records.slice(start, start + pageSize);
  const firstItem = records.length === 0 ? 0 : start + 1;
  const lastItem = Math.min(start + pageSize, records.length);

  return (
    <div className="mt-4">
      <label className="sr-only" htmlFor="verification-history-search">
        Cari email, NIM, atau nama tampilan
      </label>
      <input
        id="verification-history-search"
        type="search"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        placeholder="Cari email, NIM, atau nama tampilan"
        className="h-[34px] w-full border border-[#d5d5d5] bg-white px-2.5 text-[10px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#202020]"
      />

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse text-left">
          <thead>
            <tr className="h-[30px] border border-[#d5d5d5] bg-[#ededed] text-[9px] font-semibold">
              <th scope="col" className="px-2.5">
                Nama / email partisipan
              </th>
              <th scope="col" className="px-2.5">
                NIM
              </th>
              <th scope="col" className="px-2.5">
                Waktu verifikasi ↓
              </th>
              <th scope="col" className="px-2.5">
                Validator
              </th>
            </tr>
          </thead>
          <tbody>
            {pageRecords.length > 0 ? (
              pageRecords.map((participant) => {
                const verifiedAt = formatVerificationDate(
                  participant.validatedAt ?? ""
                );

                return (
                  <tr
                    key={participant.id}
                    className="h-[51px] border-b border-[#e5e5e5] text-[9px]"
                  >
                    <td className="px-2.5 py-2">
                      <p className="font-semibold">{participant.name}</p>
                      <p className="mt-0.5 text-[8px] text-[#777]">
                        {participant.email}
                      </p>
                    </td>
                    <td className="px-2.5">{participant.nim}</td>
                    <td className="px-2.5 py-2">
                      <p>{verifiedAt.date}</p>
                      <p className="mt-0.5 text-[8px] text-[#777]">
                        {verifiedAt.time}
                      </p>
                    </td>
                    <td className="px-2.5 py-2">
                      <p>{participant.validatorName || "—"}</p>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan={4}
                  className="h-[100px] border-b border-[#e5e5e5] px-4 text-center text-[10px] text-[#777]"
                >
                  {participants.some(
                    (participant) => participant.validatedAt !== null
                  )
                    ? "Tidak ada riwayat yang cocok dengan pencarian."
                    : "Belum ada riwayat verifikasi."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[9px] text-[#777]">
        <p>
          {records.length > 0
            ? `${firstItem}–${lastItem} dari ${records.length} verifikasi`
            : "Belum ada verifikasi"}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
            className="min-h-7 border border-[#ccc] px-2.5 disabled:cursor-not-allowed disabled:bg-[#eee] disabled:text-[#999]"
          >
            Sebelumnya
          </button>
          <span>
            {records.length > 0 ? `${currentPage} / ${pageCount}` : "— / —"}
          </span>
          <button
            type="button"
            disabled={currentPage >= pageCount}
            onClick={() => setPage(currentPage + 1)}
            className="min-h-7 border border-[#777] px-2.5 disabled:cursor-not-allowed disabled:border-[#ccc] disabled:bg-[#eee] disabled:text-[#999]"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>
  );
}
