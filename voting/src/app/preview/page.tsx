"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CircleCheck, Clock3, ShieldCheck, Sprout, X } from "lucide-react";
import { AccessDeniedView } from "@/components/access-denied-view";
import { AppShell } from "@/components/app-shell";
import { CandidateCard } from "@/components/candidate-card";
import { LoginView } from "@/components/login-view";
import { Banner, Button, Card, CardTitle, ElectionBadge, PageIntro, VoterBadge } from "@/components/ui";
import { formatToday } from "@/lib/voting/format";
import type { Position, Selections } from "@/lib/voting/types";

const PREVIEW_POSITIONS: Position[] = [
  {
    id: "pos-ketua",
    name: "Ketua Umum KMK",
    order: 1,
    candidates: [
      {
        id: "cand-1",
        number: 1,
        name: "Andreas Pratama",
        profile: "Teknik Informatika · Angkatan 2023",
        photoUrl: null,
        vision: "Mewujudkan KMK ITERA yang hangat, solid, dan berdampak dalam pelayanan.",
        missions: [
          "Mempererat persekutuan lintas angkatan dan program studi.",
          "Menghadirkan program pelayanan sosial dan liturgi yang konsisten.",
        ],
        workProgram: "Misa Bulanan Kampus & KMK Peduli",
      },
      {
        id: "cand-2",
        number: 2,
        name: "Bernadette Clarissa",
        profile: "Arsitektur · Angkatan 2023",
        photoUrl: null,
        vision: "KMK ITERA bertumbuh bersama dalam iman, persaudaraan, dan prestasi.",
        missions: [
          "Kaderisasi pengurus yang terbuka dan berkelanjutan.",
          "Transparansi kegiatan dan komunikasi aktif seluruh anggota.",
        ],
        workProgram: "Retret Akbar & Forum Akademik KMK",
      },
    ],
  },
  {
    id: "pos-wakil",
    name: "Wakil Ketua Umum",
    order: 2,
    candidates: [
      {
        id: "cand-3",
        number: 1,
        name: "Christian Adi Nugroho",
        profile: "Teknik Elektro · Angkatan 2024",
        photoUrl: null,
        vision: "Sinergi operasional kepengurusan yang responsif dan ramah bagi anggota baru.",
        missions: [
          "Pendampingan aktif setiap divisi kepengurusan.",
          "Membuka kanal aspirasi anggota yang mudah diakses.",
        ],
        workProgram: "Evaluasi Triwulan & KMK Connect",
      },
      {
        id: "cand-4",
        number: 2,
        name: "Dian Rosari Situmorang",
        profile: "Sains Data · Angkatan 2024",
        photoUrl: null,
        vision: "Pelayanan kreatif, tertib, dan terukur bagi seluruh keluarga besar KMK.",
        missions: [
          "Digitalisasi arsip dan administrasi kegiatan KMK.",
          "Program mentoring mahasiswa baru Katolik ITERA.",
        ],
        workProgram: "Portal Anggota & Welcome Maba",
      },
    ],
  },
];

type PreviewTab = "masuk" | "surat-suara" | "selesai" | "email-ditolak" | "belum-dpt" | "belum-buka";

const TABS: readonly [PreviewTab, string][] = [
  ["masuk", "Masuk (Login)"],
  ["surat-suara", "Surat suara"],
  ["selesai", "Selesai"],
  ["email-ditolak", "Email ditolak"],
  ["belum-dpt", "Belum di DPT"],
  ["belum-buka", "Belum dibuka"],
];

function PreviewToolbar({ tab, onChange }: { tab: PreviewTab; onChange: (t: PreviewTab) => void }) {
  return (
    <div className="border-b border-line bg-surface/95 px-4 py-2 text-xs">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-maroon">Mode Audit Desain (Lokal)</span>
        <div className="flex flex-wrap items-center gap-1">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              className={`rounded-tag px-2.5 py-1 font-bold transition-colors ${tab === key ? "bg-coral text-surface" : "text-ink hover:bg-gold/70"
                }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function DesignPreviewPage() {
  const router = useRouter();
  const isDev = process.env.NODE_ENV === "development";
  const [tab, setTab] = useState<PreviewTab>("masuk");
  const [selections, setSelections] = useState<Selections>({ "pos-ketua": "cand-1" });
  const [confirming, setConfirming] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!isDev) router.replace("/");
  }, [isDev, router]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirming && !dialog.open) dialog.showModal();
    if (!confirming && dialog.open) dialog.close();
  }, [confirming]);

  if (!isDev) return null;

  const filled = PREVIEW_POSITIONS.filter((p) => Boolean(selections[p.id])).length;
  const chosen = PREVIEW_POSITIONS.map((p) => ({
    position: p,
    candidate: p.candidates.find((c) => c.id === selections[p.id]),
  }));

  if (tab === "masuk") {
    return (
      <div className="flex min-h-dvh flex-col">
        <PreviewToolbar tab={tab} onChange={setTab} />
        <Suspense fallback={null}>
          <LoginView onPreviewLogin={() => setTab("surat-suara")} />
        </Suspense>
      </div>
    );
  }

  if (tab === "email-ditolak") {
    return (
      <div className="flex min-h-dvh flex-col">
        <PreviewToolbar tab={tab} onChange={setTab} />
        <AccessDeniedView
          reason="invalid_email"
          email="stinart123@gmail.com"
          onPreviewRetry={() => setTab("surat-suara")}
          onPreviewBack={() => setTab("masuk")}
        />
      </div>
    );
  }

  if (tab === "belum-dpt") {
    return (
      <div className="flex min-h-dvh flex-col">
        <PreviewToolbar tab={tab} onChange={setTab} />
        <AccessDeniedView
          reason="not_in_dpt"
          email="mario.123140023@student.itera.ac.id"
          nim="123140023"
          onReload={() => setTab("surat-suara")}
          onSignOut={() => setTab("masuk")}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <PreviewToolbar tab={tab} onChange={setTab} />
      <AppShell
        status={tab === "belum-buka" ? "DRAFT" : "OPEN"}
        onSignOut={() => setTab("masuk")}
        bottomBar={
          tab === "surat-suara" ? (
            <section
              aria-label="Ringkasan pilihan"
              className="sticky bottom-0 z-10 border-t border-line bg-surface/95 backdrop-blur-xs"
            >
              <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4 px-5 py-4 sm:px-6">
                <div>
                  <p className="text-sm font-bold text-ink tabular-nums">
                    {filled} dari {PREVIEW_POSITIONS.length} jabatan
                  </p>
                  <p className="text-xs text-ink-3">Sudah dipilih</p>
                </div>
                <Button onClick={() => setConfirming(true)} disabled={filled < PREVIEW_POSITIONS.length}>
                  Tinjau pilihan
                </Button>
              </div>
            </section>
          ) : undefined
        }
      >
        {tab === "surat-suara" && (
          <>
            <PageIntro eyebrow="Pemira KMK ITERA 2026/2027 · 2 jabatan" title="Surat suara">
              Pilih 1 kandidat untuk setiap jabatan, lalu klik Tinjau pilihan di bagian bawah.
            </PageIntro>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface px-4 py-3 text-xs">
              <div className="min-w-0">
                <span className="font-bold text-ink">Mario Fransiskus Sitepu</span>
                <span className="mx-1.5 text-ink-3">·</span>
                <span className="font-bold text-ink-2 tabular-nums">123140023</span>
                <span className="mx-1.5 text-ink-3">·</span>
                <span className="text-ink-2">Teknik Informatika</span>
              </div>
              <span className="font-bold text-open-text">Terdaftar DPT</span>
            </div>

            <Banner>Pilihanmu rahasia dan tidak bisa diubah setelah dikirim.</Banner>

            {PREVIEW_POSITIONS.map((pos, index) => (
              <section
                key={pos.id}
                aria-labelledby={`preview-jabatan-${pos.id}`}
                className="paper-card flex flex-col gap-4 rounded-card border border-line bg-surface p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-header font-serif text-xs font-bold tabular-nums text-gold-ink">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h2 id={`preview-jabatan-${pos.id}`} className="min-w-0 font-serif text-lg font-bold text-ink">
                      {pos.name}
                    </h2>
                  </div>
                  <span
                    className={`shrink-0 text-xs tabular-nums ${selections[pos.id] ? "font-bold text-open-text" : "text-ink-3"
                      }`}
                  >
                    {selections[pos.id] ? "Sudah dipilih" : `${pos.candidates.length} kandidat`}
                  </span>
                </div>
                <div role="radiogroup" aria-labelledby={`preview-jabatan-${pos.id}`} className="flex flex-col gap-3">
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
            ))}

            <dialog
              ref={dialogRef}
              aria-labelledby="preview-konfirmasi-judul"
              onClose={() => setConfirming(false)}
              className="dialog-card m-auto w-[calc(100%-2.5rem)] max-w-md flex-col gap-5 rounded-card border border-line bg-surface p-6 text-ink backdrop:bg-ink/35 open:flex"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-header text-gold-ink"
                    aria-hidden
                  >
                    <CircleCheck className="size-[18px]" strokeWidth={1.75} />
                  </span>
                  <div>
                    <h2 id="preview-konfirmasi-judul" className="font-serif text-xl font-bold leading-snug">
                      Yakin dengan pilihanmu?
                    </h2>
                    <p className="text-xs text-ink-2">Cek lagi sebelum suaramu dikirim</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  aria-label="Tutup"
                  className="grid size-8 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-sunken hover:text-ink"
                >
                  <X className="size-4" strokeWidth={1.75} aria-hidden />
                </button>
              </div>
              <ul className="divide-y divide-line rounded-control border border-line bg-canvas/80 px-4">
                {chosen.map(({ position, candidate }) => (
                  <li key={position.id} className="py-3">
                    <p className="text-xs text-ink-3">{position.name}</p>
                    <p className="mt-0.5 text-sm font-bold text-ink tabular-nums">
                      {candidate?.number ? `${String(candidate.number).padStart(2, "0")} · ` : ""}
                      {candidate?.name ?? "Belum dipilih"}
                    </p>
                  </li>
                ))}
              </ul>
              <Banner>Mode pratinjau desain lokal — tidak mengirim data ke database.</Banner>
              <div className="flex gap-2.5">
                <Button variant="secondary" className="flex-1" onClick={() => setConfirming(false)}>
                  Ubah pilihan
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    setConfirming(false);
                    setTab("selesai");
                  }}
                >
                  Lihat layar selesai
                </Button>
              </div>
            </dialog>
          </>
        )}

        {tab === "selesai" && (
          <>
            <PageIntro eyebrow={formatToday()} title="Terima kasih, suaramu sudah masuk">
              Partisipasimu dalam Pemira KMK ITERA 2026/2027 telah tercatat dengan aman.
            </PageIntro>
            <Card accent className="flex flex-col gap-4">
              <div className="flex items-start gap-3.5">
                <span
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-open-bg text-open-text"
                  aria-hidden
                >
                  <ShieldCheck className="size-[18px]" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <CardTitle aside={<VoterBadge status="VOTED" />}>Suara tersimpan aman</CardTitle>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
                    Pilihanmu disimpan terpisah dari data dirimu, sehingga panitia tidak dapat mengetahui siapa kandidat yang kamu pilih.
                  </p>
                </div>
              </div>
              <div className="rounded-control border border-line bg-canvas/80 px-4 py-3 text-xs font-bold text-ink-2 tabular-nums">
                Tercatat pada 29 Des 2026, 23.10 WIB
              </div>
            </Card>
            <Card className="flex flex-col gap-5">
              <div className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-header text-gold-ink" aria-hidden>
                  <Sprout className="size-[18px]" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <CardTitle>Tunggu pengumuman hasil</CardTitle>
                  <p className="mt-1 text-sm leading-relaxed text-ink-2">
                    Hasil rekapitulasi akan diumumkan panitia KMK ITERA setelah seluruh waktu pemungutan suara berakhir.
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-2.5 border-t border-line pt-4 sm:flex-row sm:justify-between">
                <a
                  href="https://kmk.ukm.itera.ac.id/"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-line-strong bg-surface px-4 text-sm font-bold text-ink hover:bg-sunken"
                >
                  <span>Kembali ke web KMK</span>
                  <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
                </a>
                <Button variant="secondary" onClick={() => setTab("surat-suara")}>
                  Kembali ke surat suara
                </Button>
              </div>
            </Card>
          </>
        )}

        {tab === "belum-buka" && (
          <>
            <PageIntro eyebrow={formatToday()} title="Pemilihan KMK ITERA">
              Akun aktif: mario.123140023@student.itera.ac.id
            </PageIntro>
            <Card accent className="flex flex-col gap-5">
              <div className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-header text-gold-ink" aria-hidden>
                  <Clock3 className="size-[18px]" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <CardTitle aside={<ElectionBadge status="DRAFT" />}>Pemungutan suara belum dibuka</CardTitle>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
                    Saat ini belum ada pemilihan yang sedang dibuka. Pantau pengumuman resmi dari panitia KMK ITERA, lalu kembali ke halaman ini saat jadwal voting dimulai.
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-2.5 border-t border-line pt-4 sm:flex-row sm:justify-between">
                <a
                  href="https://kmk.ukm.itera.ac.id/"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-line-strong bg-surface px-4 text-sm font-bold text-ink hover:bg-sunken"
                >
                  <span>Kembali ke web KMK</span>
                  <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
                </a>
                <Button variant="secondary" onClick={() => setTab("masuk")}>
                  Keluar dari akun
                </Button>
              </div>
            </Card>
          </>
        )}
      </AppShell>
    </div>
  );
}
