"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, LogOut, X } from "lucide-react";
import { AboutSoraView } from "@/components/about-sora-view";
import { AccessDeniedView } from "@/components/access-denied-view";
import { AppShell } from "@/components/app-shell";
import { CandidateCard } from "@/components/candidate-card";
import { LoginView } from "@/components/login-view";
import { Button, Card, Mascot, PageIntro, Spinner } from "@/components/ui";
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
        photoUrl: "https://randomuser.me/api/portraits/men/32.jpg",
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
        photoUrl: "https://randomuser.me/api/portraits/women/44.jpg",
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

type PreviewTab =
  | "masuk"
  | "tentang"
  | "surat-suara"
  | "selesai"
  | "email-ditolak"
  | "belum-dpt"
  | "belum-buka"
  | "memuat"
  | "not-found";

const TABS: readonly [PreviewTab, string][] = [
  ["masuk", "Masuk"],
  ["tentang", "Tentang Sora"],
  ["surat-suara", "Surat suara"],
  ["selesai", "Selesai"],
  ["email-ditolak", "Email ditolak"],
  ["belum-dpt", "Belum di DPT"],
  ["belum-buka", "Belum dibuka"],
  ["memuat", "Memuat"],
  ["not-found", "404"],
];

function PreviewToolbar({ tab, onChange }: { tab: PreviewTab; onChange: (t: PreviewTab) => void }) {
  return (
    <div className="border-b border-line bg-surface px-4 py-2 text-xs">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium text-ink-3">AUDIT DESAIN</span>
        <div className="flex flex-wrap items-center gap-1">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              className={`cursor-pointer rounded-tag px-2.5 py-1 font-medium transition-colors ${
                tab === key ? "bg-ink text-canvas" : "text-ink-2 hover:bg-surface-warm hover:text-ink"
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
  const [selections, setSelections] = useState<Selections>({});
  const [stepIndex, setStepIndex] = useState(0);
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

  const safeStep = Math.min(stepIndex, PREVIEW_POSITIONS.length - 1);
  const currentPos = PREVIEW_POSITIONS[safeStep];
  const isFirstStep = safeStep === 0;
  const isLastStep = safeStep === PREVIEW_POSITIONS.length - 1;
  const currentSelected = Boolean(selections[currentPos.id]);
  const filled = PREVIEW_POSITIONS.filter((p) => Boolean(selections[p.id])).length;
  const chosen = PREVIEW_POSITIONS.map((p) => ({
    position: p,
    candidate: p.candidates.find((c) => c.id === selections[p.id]),
  }));

  function toggleCandidate(positionId: string, candidateId: string) {
    setSelections((prev) => {
      if (prev[positionId] === candidateId) {
        const next = { ...prev };
        delete next[positionId];
        return next;
      }
      return { ...prev, [positionId]: candidateId };
    });
  }

  function handleNextOrReview() {
    if (!currentSelected) return;
    if (!isLastStep) {
      setStepIndex(safeStep + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setConfirming(true);
  }

  if (tab === "masuk") {
    return (
      <div className="flex min-h-dvh flex-col">
        <PreviewToolbar tab={tab} onChange={setTab} />
        <Suspense fallback={null}>
          <LoginView
            onPreviewLogin={() => {
              setStepIndex(0);
              setTab("surat-suara");
            }}
            onPreviewAbout={() => setTab("tentang")}
          />
        </Suspense>
      </div>
    );
  }

  if (tab === "tentang") {
    return (
      <div className="flex min-h-dvh flex-col">
        <PreviewToolbar tab={tab} onChange={setTab} />
        <AboutSoraView onPreviewBack={() => setTab("masuk")} />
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

  if (tab === "memuat") {
    return (
      <div className="flex min-h-dvh flex-col">
        <PreviewToolbar tab={tab} onChange={setTab} />
        <AppShell narrow>
          <Spinner label="Memuat" />
        </AppShell>
      </div>
    );
  }

  if (tab === "not-found") {
    return (
      <div className="flex min-h-dvh flex-col">
        <PreviewToolbar tab={tab} onChange={setTab} />
        <AppShell narrow showKmkLink>
          <div className="flex flex-1 flex-col items-center justify-center gap-6 py-4 text-center">
            <Mascot kind="not-found" size={168} />
            <PageIntro centered eyebrow="404 · HALAMAN TIDAK DITEMUKAN" title="Maaf, halaman ini tidak ada">
              Alamat yang kamu buka mungkin salah ketik atau halamannya sudah dipindahkan. Yuk kembali ke halaman utama
              Sora KMK.
            </PageIntro>
            <div className="flex w-full flex-col gap-2.5 pt-1">
              <Button variant="primary" onClick={() => setTab("masuk")} className="w-full">
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                <span>Kembali ke halaman utama</span>
              </Button>
              <Button variant="secondary" onClick={() => setTab("tentang")} className="w-full">
                Apa itu Sora KMK?
              </Button>
            </div>
          </div>
        </AppShell>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <PreviewToolbar tab={tab} onChange={setTab} />
      <AppShell
        wide={tab === "surat-suara"}
        narrow={tab !== "surat-suara"}
        status={tab === "belum-buka" ? "DRAFT" : "OPEN"}
        onSignOut={() => setTab("masuk")}
        progress={tab === "surat-suara" ? { current: filled, total: PREVIEW_POSITIONS.length } : undefined}
        bottomBar={
          tab === "surat-suara" ? (
            <section
              aria-label="Navigasi surat suara"
              inert={!currentSelected || undefined}
              className={`fixed inset-x-0 bottom-0 z-20 border-t border-line bg-canvas/95 backdrop-blur-xs transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                currentSelected
                  ? "translate-y-0 opacity-100"
                  : "pointer-events-none translate-y-full opacity-0"
              }`}
            >
              <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <p className="text-xs font-medium text-ink-2">Pilihan tersimpan</p>
                <Button
                  variant="primary"
                  onClick={handleNextOrReview}
                  tabIndex={currentSelected ? 0 : -1}
                >
                  <span>{isLastStep ? "Tinjau pilihan" : "Lanjut"}</span>
                  {!isLastStep && <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />}
                </Button>
              </div>
            </section>
          ) : undefined
        }
      >
        {tab === "surat-suara" && (
          <>
            <div key={currentPos.id} className="sora-enter flex flex-col gap-6 pb-24">
              {!isFirstStep && (
                <button
                  type="button"
                  onClick={() => {
                    setStepIndex(safeStep - 1);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-tag px-2 py-1 -ml-2 text-xs font-medium text-ink-2 transition-colors hover:bg-surface-warm hover:text-ink"
                >
                  <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                  <span>Kembali ke jabatan sebelumnya</span>
                </button>
              )}

              <PageIntro eyebrow="Pemira KMK ITERA 2026/2027" title={currentPos.name}>
                Pilih 1 kandidat untuk posisi ini — pilihanmu bersifat rahasia. Kamu masuk sebagai{" "}
                <strong className="font-semibold text-ink">Mario Fransiskus Sitepu</strong> (Teknik Informatika, NIM{" "}
                <span className="font-mono tabular-nums">123140023</span>). Bukan kamu?{" "}
                <button
                  type="button"
                  onClick={() => setTab("masuk")}
                  className="inline cursor-pointer font-medium text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:text-coral-ink hover:decoration-coral-ink"
                >
                  Keluar Disini
                </button>
              </PageIntro>

              <section aria-label={currentPos.name}>
                <div
                  role="radiogroup"
                  aria-label={currentPos.name}
                  className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2"
                >
                  {currentPos.candidates.map((c) => (
                    <CandidateCard
                      key={c.id}
                      candidate={c}
                      selected={selections[currentPos.id] === c.id}
                      onToggle={() => toggleCandidate(currentPos.id, c.id)}
                    />
                  ))}
                </div>
              </section>
            </div>

            <dialog
              ref={dialogRef}
              aria-labelledby="preview-konfirmasi-judul"
              onClose={() => setConfirming(false)}
              className="dialog-card m-auto w-[calc(100%-2rem)] max-w-md flex-col gap-5 rounded-card border-2 border-ink bg-surface p-6 text-ink backdrop:bg-ink/40 open:flex"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] font-medium text-ink-3">KONFIRMASI SUARA</p>
                  <h2 id="preview-konfirmasi-judul" className="mt-1 text-xl font-semibold leading-snug">
                    Periksa pilihanmu
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  aria-label="Tutup"
                  className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-tag text-ink-2 hover:bg-surface-warm hover:text-ink"
                >
                  <X className="size-4" strokeWidth={1.75} aria-hidden />
                </button>
              </div>
              <Card className="p-0">
                <ul className="divide-y divide-line px-4">
                  {chosen.map(({ position, candidate }) => (
                    <li key={position.id} className="py-3.5">
                      <p className="font-mono text-[11px] text-ink-3">{position.name}</p>
                      <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">
                        {candidate?.number ? `${String(candidate.number).padStart(2, "0")} · ` : ""}
                        {candidate?.name ?? "Belum dipilih"}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
              <div className="flex flex-col gap-2.5">
                <Button
                  className="w-full"
                  onClick={() => {
                    setConfirming(false);
                    setTab("selesai");
                  }}
                >
                  <Check className="size-4" strokeWidth={2.25} aria-hidden />
                  <span>Lihat layar selesai</span>
                </Button>
                <Button variant="ghost" className="w-full" onClick={() => setConfirming(false)}>
                  Ubah pilihan
                </Button>
                <p className="text-center text-xs text-ink-3">
                  Mode pratinjau desain — tidak mengirim data ke database.
                </p>
              </div>
            </dialog>
          </>
        )}

        {tab === "selesai" && (
          <>
            <div className="flex flex-col items-center gap-4 pt-2 text-center">
              <Mascot kind="success" size={164} />
              <PageIntro centered eyebrow="Pemira KMK ITERA 2026/2027" title="Suaramu sudah tercatat">
                Terima kasih sudah berpartisipasi,{" "}
                <strong className="font-bold text-coral-ink">Mario</strong>. Pilihanmu disimpan secara rahasia dan
                terpisah dari data dirimu.
              </PageIntro>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col items-center justify-center rounded-card border-[1.5px] border-line bg-surface p-5 text-center">
                <span className="text-lg font-semibold text-open-text">Tercatat</span>
                <span className="mt-1 text-xs text-ink-3">Status hak pilih</span>
              </div>
              <div className="flex flex-col items-center justify-center rounded-card border-[1.5px] border-line bg-surface p-5 text-center">
                <span className="whitespace-nowrap font-mono text-[13px] font-semibold text-ink tabular-nums">
                  30 Des 2026, 23.10 WIB
                </span>
                <span className="mt-1 text-xs text-ink-3">Waktu suara masuk</span>
              </div>
            </div>
            <p className="text-center text-xs leading-relaxed text-ink-2">
              Hasil rekapitulasi akan diumumkan panitia KMK St. Thomas Aquinas ITERA setelah waktu pemungutan suara berakhir.
            </p>
            <div className="mt-2 flex flex-col gap-2.5">
              <a
                href="https://kmk.ukm.itera.ac.id/"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border-2 border-ink border-b-[4px] border-b-brand-deep bg-ink px-5 text-sm font-semibold text-canvas transition-[background-color,transform] duration-150 hover:bg-brand-hover active:translate-y-[1px] active:border-b-[3px]"
              >
                <span>Kembali ke website KMK</span>
                <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
              </a>
              <Button variant="secondary" onClick={() => setTab("surat-suara")} className="w-full">
                Kembali ke surat suara
              </Button>
            </div>
          </>
        )}

        {tab === "belum-buka" && (
          <>
            <div className="flex flex-col items-center gap-4 pt-2 text-center">
              <Mascot kind="waiting" size={156} />
              <PageIntro centered eyebrow="PEMIRA KMK ITERA" title="Pemungutan suara belum dibuka">
                Saat ini belum ada pemilihan yang sedang dibuka. Pantau pengumuman resmi panitia KMK ITERA, lalu kembali saat jadwal voting dimulai.
              </PageIntro>
            </div>
            <Card className="p-0">
              <dl className="px-5">
                <div className="py-3.5">
                  <dt className="font-mono text-[11px] text-ink-3">Akun aktif</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-ink wrap-anywhere">
                    mario.123140023@student.itera.ac.id
                  </dd>
                </div>
              </dl>
            </Card>
            <div className="flex flex-col gap-2.5">
              <a
                href="https://kmk.ukm.itera.ac.id/"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border-2 border-ink border-b-[4px] border-b-brand-deep bg-ink px-5 text-sm font-semibold text-canvas transition-[background-color,transform] duration-150 hover:bg-brand-hover active:translate-y-[1px] active:border-b-[3px]"
              >
                <span>Kembali ke website KMK</span>
                <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
              </a>
              <Button variant="secondary" onClick={() => setTab("masuk")} className="w-full">
                <LogOut className="size-4" strokeWidth={1.75} aria-hidden />
                Keluar dari akun
              </Button>
            </div>
          </>
        )}
      </AppShell>
    </div>
  );
}
