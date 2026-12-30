"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button, PageIntro } from "@/components/ui";

const KEY_PRINCIPLES = [
  {
    title: "Rahasia dan terpisah dari identitas",
    detail:
      "Pilihan kandidatmu disimpan terpisah dari NIM dan email. Panitia hanya melihat apakah kamu sudah memilih, bukan siapa yang kamu pilih.",
  },
  {
    title: "Satu mahasiswa, satu suara",
    detail:
      "Akses memakai akun resmi @student.itera.ac.id yang dicocokkan otomatis dengan Daftar Pemilih Tetap (DPT) KMK ITERA.",
  },
  {
    title: "Cepat, ringkas, dan transparan",
    detail:
      "Proses memilih selesai dalam hitungan menit tanpa kertas, dan hasil rekapitulasi dihitung otomatis setelah waktu pemungutan suara ditutup.",
  },
] as const;

export function AboutSoraView({ onPreviewBack }: { onPreviewBack?: () => void }) {
  return (
    <AppShell narrow showKmkLink>
      {onPreviewBack ? (
        <button
          type="button"
          onClick={onPreviewBack}
          className="-ml-2 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-tag px-2 py-1 text-xs font-medium text-ink-2 transition-colors hover:bg-surface-warm hover:text-ink"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
          <span>Kembali ke halaman masuk</span>
        </button>
      ) : (
        <Link
          href="/"
          className="-ml-2 inline-flex w-fit items-center gap-1.5 rounded-tag px-2 py-1 text-xs font-medium text-ink-2 transition-colors hover:bg-surface-warm hover:text-ink"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
          <span>Kembali ke halaman masuk</span>
        </Link>
      )}

      {/* Banner ilustrasi bergaya Opelia (162922) */}
      <div className="flex items-center justify-center rounded-card border-[1.5px] border-line bg-surface-warm px-6 py-7">
        {/* eslint-disable-next-line @next/next/no-img-element -- ilustrasi khusus Tentang Sora KMK */}
        <img
          src="/sora/mascot-about.svg"
          alt="Ilustrasi maskot merpati Sora memasukkan surat suara ke kotak suara"
          width={290}
          height={190}
          className="h-auto w-full max-w-[290px] object-contain select-none"
        />
      </div>

      <PageIntro eyebrow="TENTANG SORA KMK" title="Apa itu Sora KMK?">
        <strong className="font-semibold text-ink">SORA (Sistem Online Pemira)</strong> adalah platform pemungutan
        suara digital resmi Keluarga Mahasiswa Katolik (KMK) St. Thomas Aquinas Institut Teknologi Sumatera. Dibuat oleh
        Divisi Implementasi Teknologi (IMTEK) agar Pemira berjalan mudah, jujur, dan bisa diikuti seluruh anggota KMK.
      </PageIntro>

      {/* 2 kartu ringkas gaya Opelia */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col items-center justify-center rounded-card border-[1.5px] border-line bg-surface px-4 py-4 text-center">
          <span className="text-base font-semibold text-ink">100% Rahasia</span>
          <span className="mt-0.5 text-xs text-ink-3">Suara terpisah dari NIM</span>
        </div>
        <div className="flex flex-col items-center justify-center rounded-card border-[1.5px] border-line bg-surface px-4 py-4 text-center">
          <span className="text-base font-semibold text-ink">IMTEK KMK</span>
          <span className="mt-0.5 text-xs text-ink-3">Dari & untuk KMK ITERA</span>
        </div>
      </div>

      {/* Daftar poin utama gaya Opelia (162922) */}
      <section className="flex flex-col gap-3.5 pt-1">
        <h2 className="font-mono text-xs font-medium tracking-[0.06em] text-ink-3 uppercase">
          Yang dijaga oleh Sora
        </h2>
        <ul className="flex flex-col gap-3.5">
          {KEY_PRINCIPLES.map((item) => (
            <li key={item.title} className="flex items-start gap-3">
              <span className="mt-2 size-2 shrink-0 rounded-full bg-coral" aria-hidden />
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-snug text-ink">{item.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-2">{item.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-3 pt-2">
        {onPreviewBack ? (
          <Button variant="primary" onClick={onPreviewBack} className="w-full">
            <span>Masuk untuk memilih</span>
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
        ) : (
          <Link
            href="/"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border-2 border-ink border-b-[4px] border-b-brand-deep bg-ink px-5 text-sm font-semibold text-canvas transition-[background-color,transform] duration-150 hover:bg-brand-hover active:translate-y-[1px] active:border-b-[3px]"
          >
            <span>Masuk untuk memilih</span>
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Link>
        )}

        <p className="flex flex-wrap items-center justify-center gap-1.5 text-center text-xs text-ink-2">
          <Mail className="size-3.5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden />
          <span>Punya pertanyaan seputar Pemira? Hubungi</span>
          <a
            href="mailto:kmkvoting@gmail.com"
            className="font-semibold text-coral-ink underline-offset-2 hover:underline"
          >
            kmkvoting@gmail.com
          </a>
        </p>
      </div>
    </AppShell>
  );
}
