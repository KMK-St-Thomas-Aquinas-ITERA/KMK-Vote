import type { Metadata } from "next";
import Link from "next/link";
import {
  ParticipantsTable,
  type ParticipantRecord,
} from "./participants-table";
import { localDemoParticipants } from "./demo-data";

export const metadata: Metadata = {
  title: "Daftar Partisipan | Web Validating",
  description: "Dashboard validasi partisipan TPS KMK ITERA.",
};

const summaryLabels = [
  "Partisipan tercatat",
  "Belum Diverifikasi",
  "Tervalidasi",
  "Sudah Memilih",
];

const statusFilters = [
  "Semua",
  "Belum Diverifikasi (PENDING)",
  "Tervalidasi (VALIDATED · belum memilih)",
  "Sudah Memilih (VOTED)",
];

const isLocalDemo = process.env.NODE_ENV === "development";
const participants: ParticipantRecord[] = isLocalDemo
  ? localDemoParticipants
  : [];

const summaryValues = [
  participants.length,
  participants.filter((participant) => participant.status === "PENDING").length,
  participants.filter((participant) => participant.status === "VALIDATED").length,
  participants.filter((participant) => participant.status === "VOTED").length,
];

export default function DashboardPage() {
  return (
    <div className="flex min-h-dvh flex-col border-4 border-[#292929] bg-white font-sans text-[#303030]">
      <header>
        <div className="bg-[#e8e8e8] px-[14px] py-[12px]">
          <h1 className="text-[15px] font-semibold leading-5">
            02 / Dashboard daftar partisipan
          </h1>
          <p className="mt-1 text-[10px] leading-4 text-[#737373]">
            {isLocalDemo
              ? "Data contoh sintetis untuk pratinjau lokal; tidak terhubung atau tersimpan ke backend."
              : "Dashboard validasi identitas. Data partisipan akan tampil setelah dataset asli tersedia."}
          </p>
        </div>
        <div aria-hidden className="h-[9px] bg-[#292929]" />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-[#d4d4d4] bg-white px-3 py-3 md:px-4">
          <div className="flex min-w-[190px] items-center gap-2">
            <div
              role="img"
              aria-label="Area logo SORA KMK"
              className="flex h-[30px] w-[34px] shrink-0 items-center justify-center border border-[#d5d5d5] bg-[#ededed] text-[7px] text-[#777]"
            >
              LOGO
            </div>
            <div>
              <p className="text-[10px] font-semibold leading-4">SORA KMK</p>
              <p className="text-[8px] leading-3 text-[#777]">
                Web Validating · TPS KMK ITERA
              </p>
            </div>
          </div>

          <div className="min-w-[155px]">
            <p className="text-[7px] uppercase tracking-wide text-[#777]">
              Periode aktif
            </p>
            <p className="text-[9px] font-medium">
              {isLocalDemo ? "Simulasi Lokal · OPEN" : "Belum ditentukan"}
            </p>
          </div>

          <p className="flex items-center gap-1.5 text-[9px] text-[#666]">
            <span
              aria-hidden
              className="size-1.5 rounded-full bg-[#999]"
            />
            Mode pratinjau · tanpa autentikasi
          </p>

          <Link
            href="/"
            className="border border-[#aaa] px-3 py-1.5 text-[9px] font-medium hover:bg-[#f4f4f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
          >
            Kembali
          </Link>
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="border-b border-[#d5d5d5] bg-[#f7f7f7] px-3 py-3 md:w-[130px] md:shrink-0 md:border-b-0 md:border-r md:px-[10px] md:py-4">
          <p className="mb-2 text-[7px] uppercase tracking-wide text-[#777]">
            Area validator
          </p>
          <nav aria-label="Menu validator" className="flex gap-2 md:flex-col">
            <Link
              href="/dashboard"
              aria-current="page"
              className="border border-[#d1d1d1] bg-[#ededed] px-2 py-1.5 text-[9px] font-semibold"
            >
              Daftar Partisipan
            </Link>
            <button
              type="button"
              disabled
              className="cursor-not-allowed px-2 py-1.5 text-left text-[9px] text-[#777]"
            >
              Riwayat Verifikasi
            </button>
          </nav>

          <div className="mt-6 hidden text-[8px] leading-[1.45] text-[#777] md:block">
            <p className="font-semibold text-[#333]">Hanya validasi identitas</p>
            <p className="mt-1">
              Data pilihan dan perolehan suara tidak ditampilkan.
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-3 py-4 md:px-[18px] md:py-4">
          <div className="mb-3">
            <h2 className="text-[16px] font-semibold leading-6">
              Daftar Partisipan
            </h2>
            <p className="mt-0.5 text-[9px] leading-4 text-[#777]">
              Daftar persisten untuk validasi identitas, bukan antrean atau
              daftar hadir.
            </p>
          </div>

          <section
            aria-label="Ringkasan partisipan"
            className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
          >
            {summaryLabels.map((label, index) => (
              <div
                key={label}
                className="min-h-[70px] border border-[#d5d5d5] px-2.5 py-2"
              >
                <p className="text-[9px]">{label}</p>
                <p
                  aria-label={`${label}: ${
                    isLocalDemo ? summaryValues[index] : "belum ada data"
                  }`}
                  className="mt-0.5 text-[18px] font-semibold leading-6"
                >
                  {isLocalDemo ? summaryValues[index] : "—"}
                </p>
                <p className="text-[7px] text-[#888]">
                  {isLocalDemo ? "Data demo lokal" : "Menunggu dataset"}
                </p>
              </div>
            ))}
          </section>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_150px]">
            <label className="sr-only" htmlFor="participant-search">
              Cari partisipan
            </label>
            <input
              id="participant-search"
              type="search"
              disabled
              placeholder="Cari email, NIM, atau nama tampilan"
              className="h-[30px] min-w-0 border border-[#d5d5d5] bg-white px-2 text-[9px] disabled:cursor-not-allowed disabled:bg-[#fafafa] disabled:text-[#777]"
            />
            <label className="sr-only" htmlFor="participant-sort">
              Urutkan partisipan
            </label>
            <select
              id="participant-sort"
              disabled
              defaultValue=""
              className="h-[30px] border border-[#d5d5d5] bg-white px-2 text-[9px] disabled:cursor-not-allowed disabled:bg-[#fafafa] disabled:text-[#777]"
            >
              <option value="">Urutkan berdasarkan</option>
              <option value="nim">NIM</option>
              <option value="name">Nama</option>
              <option value="email">Email</option>
            </select>
          </div>

          <div
            aria-label="Filter status"
            className="mt-1.5 flex flex-wrap gap-1"
          >
            {statusFilters.map((filter, index) => (
              <button
                key={filter}
                type="button"
                disabled
                aria-pressed={index === 0}
                className={`min-h-[25px] cursor-not-allowed border px-2 text-[8px] font-medium disabled:opacity-70 ${
                  index === 0
                    ? "border-[#202020] bg-[#202020] text-white"
                    : "border-[#aaa] bg-white text-[#333]"
                }`}
              >
                {filter}
              </button>
            ))}
          </div>

          <ParticipantsTable participants={participants} />

          <div className="mt-2 flex items-center justify-between text-[8px] text-[#777]">
            <p>
              {isLocalDemo
                ? `Menampilkan ${participants.length} data demo lokal`
                : "Menunggu dataset partisipan"}
            </p>
            <div className="flex items-center gap-2">
              <span>{isLocalDemo ? "1 / 1" : "— / —"}</span>
              <button
                type="button"
                disabled
                aria-label="Halaman sebelumnya"
                className="size-[25px] cursor-not-allowed border border-[#ddd] text-[#888] disabled:opacity-60"
              >
                ‹
              </button>
              <button
                type="button"
                disabled
                aria-label="Halaman selanjutnya"
                className="size-[25px] cursor-not-allowed border border-[#ddd] text-[#888] disabled:opacity-60"
              >
                ›
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
