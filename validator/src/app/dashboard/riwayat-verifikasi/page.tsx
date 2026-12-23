import type { Metadata } from "next";
import Link from "next/link";
import type { ParticipantRecord } from "../participants-table";
import { VerificationHistoryTable } from "./history-table";
import { localDemoParticipants } from "../demo-data";

export const metadata: Metadata = {
  title: "Riwayat Verifikasi | Web Validating",
  description: "Riwayat verifikasi identitas partisipan TPS KMK ITERA.",
};

const isLocalDemo = process.env.NODE_ENV === "development";
const participants: ParticipantRecord[] = isLocalDemo
  ? localDemoParticipants
  : [];
const verifications = participants.filter(
  (participant) => participant.validatedAt !== null
);
const notVotedCount = verifications.filter(
  (participant) => participant.status === "VALIDATED"
).length;
const votedCount = verifications.filter(
  (participant) => participant.status === "VOTED"
).length;

export default function VerificationHistoryPage() {
  return (
    <div className="flex min-h-dvh flex-col border-4 border-[#292929] bg-white font-sans text-[#303030]">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-[#d4d4d4] bg-white px-3 py-3 md:px-4">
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
          <span aria-hidden className="size-1.5 rounded-full bg-[#999]" />
          Mode pratinjau · tanpa autentikasi
        </p>

        <Link
          href="/dashboard"
          className="border border-[#aaa] px-3 py-1.5 text-[9px] font-medium hover:bg-[#f4f4f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
        >
          Kembali
        </Link>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="border-b border-[#d5d5d5] bg-[#f7f7f7] px-3 py-3 md:w-[130px] md:shrink-0 md:border-b-0 md:border-r md:px-[10px] md:py-4">
          <p className="mb-2 text-[7px] uppercase tracking-wide text-[#777]">
            Area validator
          </p>
          <nav aria-label="Menu validator" className="flex gap-2 md:flex-col">
            <Link
              href="/dashboard"
              className="px-2 py-1.5 text-[9px] hover:bg-[#ededed]"
            >
              Daftar Partisipan
            </Link>
            <Link
              href="/dashboard/riwayat-verifikasi"
              aria-current="page"
              className="border border-[#d1d1d1] bg-[#ededed] px-2 py-1.5 text-[9px] font-semibold"
            >
              Riwayat Verifikasi
            </Link>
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
            <h1 className="text-[16px] font-semibold leading-6">
              Riwayat Verifikasi
            </h1>
            <p className="mt-0.5 text-[9px] leading-4 text-[#777]">
              {isLocalDemo
                ? "Simulasi Lokal · Semua petugas · Hanya-baca"
                : "Semua petugas · Hanya-baca"}
            </p>
          </div>

          <section
            aria-label="Ringkasan riwayat verifikasi"
            className="flex flex-wrap items-center justify-between gap-3 border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-3"
          >
            <div>
              <h2 className="text-[16px] font-semibold leading-6">
                {isLocalDemo ? verifications.length : "—"} verifikasi tercatat
              </h2>
              <p className="mt-0.5 text-[9px] text-[#777]">
                {isLocalDemo
                  ? `${notVotedCount} belum memilih + ${votedCount} sudah memilih · Data demo lokal`
                  : "Dataset riwayat belum tersedia."}
              </p>
            </div>
            <p className="text-[8px] text-[#777]">Terbaru lebih dahulu</p>
          </section>

          <VerificationHistoryTable participants={verifications} />

          <p className="mt-4 text-[8px] leading-4 text-[#777]">
            Riwayat bersifat hanya-baca. Informasi pilihan suara tidak
            ditampilkan.
            {isLocalDemo && " Data yang ditampilkan hanya simulasi lokal."}
          </p>
        </main>
      </div>
    </div>
  );
}
