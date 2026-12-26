"use client";

import { useEffect, useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type {
  DptRecord,
  ElectionRecord,
  ParticipationStats,
} from "@/lib/dpt";
import { createClient } from "@/utils/supabase/client";
import {
  addDptVoterAction,
  type AddDptActionResult,
} from "./actions";

type StatusFilter = "ALL" | "UNVOTED" | "VOTED";
type SourceFilter = "ALL" | DptRecord["source"];

const pageSize = 25;

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function sourceLabel(source: DptRecord["source"]) {
  switch (source) {
    case "IMPORT":
      return "Impor awal";
    case "VALIDATOR_ADDED":
      return "Susulan Validator";
    case "ADMIN_ADDED":
      return "Susulan Admin";
  }
}

function StatusBadge({ votedAt }: { votedAt: string | null }) {
  const voted = votedAt !== null;
  return (
    <span
      className={`inline-flex border px-2 py-1 text-xs font-semibold ${
        voted
          ? "border-[#cfcfcf] bg-[#ededed] text-[#444]"
          : "border-[#b9d8c3] bg-[#f2faf4] text-[#245c35]"
      }`}
    >
      {voted ? "Sudah Memilih" : "Belum Memilih"}
    </span>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-[#d5d5d5] bg-white px-4 py-3">
      <p className="text-xs text-[#777]">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function AddDptForm({
  election,
  records,
}: {
  election: ElectionRecord;
  records: DptRecord[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<AddDptActionResult | null>(null);
  const canAdd = election.status === "DRAFT" || election.status === "OPEN";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const nim = String(formData.get("nim") ?? "").trim();

    if (!/^[0-9]{9}$/.test(nim)) {
      setResult({ ok: false, message: "NIM harus tepat 9 digit angka." });
      return;
    }
    if (records.some((record) => record.nim === nim)) {
      setResult({
        ok: false,
        message: "NIM tersebut sudah terdaftar pada DPT periode ini.",
      });
      return;
    }

    startTransition(async () => {
      try {
        const actionResult = await addDptVoterAction(election.id, formData);
        setResult(actionResult);
        if (actionResult.ok) {
          form.reset();
          router.refresh();
        }
      } catch {
        setResult({
          ok: false,
          message: "Koneksi terputus saat menyimpan. Muat ulang dan periksa status DPT sebelum mencoba lagi.",
        });
      }
    });
  }

  return (
    <section
      id="tambah-dpt"
      className="border border-[#d5d5d5] bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Tambah NIM DPT susulan</h2>
          <p className="mt-1 text-sm leading-5 text-[#666]">
            Periksa KTM/identitas dan kelayakan sesuai prosedur KMK. Alasan
            penambahan wajib dicatat untuk audit.
          </p>
        </div>
        {!canAdd && (
          <span className="border border-[#e5c9c9] bg-[#fff8f8] px-3 py-1.5 text-xs font-medium text-[#8a1f1f]">
            Tidak tersedia pada periode {election.status}
          </span>
        )}
      </div>

      {canAdd ? (
        <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="nim" className="mb-1 block text-sm font-medium">
              NIM <span aria-hidden="true">*</span>
            </label>
            <input
              id="nim"
              name="nim"
              inputMode="numeric"
              autoComplete="off"
              maxLength={9}
              pattern="[0-9]{9}"
              required
              className="min-h-11 w-full border border-[#cfcfcf] px-3 text-sm"
              placeholder="9 digit NIM"
            />
          </div>

          <div>
            <label htmlFor="full_name" className="mb-1 block text-sm font-medium">
              Nama lengkap <span aria-hidden="true">*</span>
            </label>
            <input
              id="full_name"
              name="full_name"
              autoComplete="name"
              required
              className="min-h-11 w-full border border-[#cfcfcf] px-3 text-sm"
              placeholder="Nama sesuai identitas"
            />
          </div>

          <div>
            <label htmlFor="faculty" className="mb-1 block text-sm font-medium">
              Fakultas
            </label>
            <input
              id="faculty"
              name="faculty"
              className="min-h-11 w-full border border-[#cfcfcf] px-3 text-sm"
              placeholder="Opsional"
            />
          </div>

          <div>
            <label htmlFor="study_program" className="mb-1 block text-sm font-medium">
              Program studi
            </label>
            <input
              id="study_program"
              name="study_program"
              className="min-h-11 w-full border border-[#cfcfcf] px-3 text-sm"
              placeholder="Opsional"
            />
          </div>

          <div>
            <label htmlFor="gender" className="mb-1 block text-sm font-medium">
              Jenis kelamin
            </label>
            <select
              id="gender"
              name="gender"
              defaultValue=""
              className="min-h-11 w-full border border-[#cfcfcf] bg-white px-3 text-sm"
            >
              <option value="">Tidak dicantumkan</option>
              <option value="L">L</option>
              <option value="P">P</option>
            </select>
          </div>

          <div>
            <label htmlFor="cohort_year" className="mb-1 block text-sm font-medium">
              Angkatan
            </label>
            <input
              id="cohort_year"
              name="cohort_year"
              type="number"
              min={2014}
              max={2100}
              className="min-h-11 w-full border border-[#cfcfcf] px-3 text-sm"
              placeholder="Opsional"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="notes" className="mb-1 block text-sm font-medium">
              Alasan/catatan pemeriksaan <span aria-hidden="true">*</span>
            </label>
            <textarea
              id="notes"
              name="notes"
              required
              rows={3}
              className="w-full border border-[#cfcfcf] px-3 py-2 text-sm"
              placeholder="Contoh: KTM dan status keanggotaan telah diperiksa."
            />
          </div>

          {result && (
            <p
              role={result.ok ? "status" : "alert"}
              className={`sm:col-span-2 border px-3 py-2 text-sm ${
                result.ok
                  ? "border-[#b9d8c3] bg-[#f2faf4] text-[#245c35]"
                  : "border-[#e5c9c9] bg-[#fff8f8] text-[#8a1f1f]"
              }`}
            >
              {result.message}
            </p>
          )}

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={isPending}
              className="min-h-11 bg-[#202020] px-5 text-sm font-semibold text-white hover:bg-[#383838] disabled:cursor-wait disabled:opacity-60"
            >
              {isPending ? "Menyimpan..." : "Tambahkan ke DPT"}
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-4 border border-[#e5e5e5] bg-[#f8f8f8] p-3 text-sm text-[#666]">
          Penambahan hanya dapat dilakukan saat periode DRAFT atau OPEN.
        </p>
      )}
    </section>
  );
}

function DptDetails({ record }: { record: DptRecord }) {
  return (
    <aside className="border border-[#d5d5d5] bg-white p-4" aria-label="Detail pemilih DPT">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-[#777]">Detail DPT</p>
          <h3 className="mt-1 text-lg font-semibold">{record.full_name}</h3>
          <p className="text-sm text-[#666]">NIM {record.nim}</p>
        </div>
        <StatusBadge votedAt={record.voted_at} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div>
          <dt className="text-xs text-[#777]">Fakultas</dt>
          <dd className="mt-0.5">{record.faculty || "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-[#777]">Program studi</dt>
          <dd className="mt-0.5">{record.study_program || "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-[#777]">Angkatan</dt>
          <dd className="mt-0.5">{record.cohort_year ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-[#777]">Sumber DPT</dt>
          <dd className="mt-0.5">{sourceLabel(record.source)}</dd>
        </div>
        {record.source !== "IMPORT" && (
          <>
            <div className="col-span-2">
              <dt className="text-xs text-[#777]">Ditambahkan</dt>
              <dd className="mt-0.5">{formatDate(record.added_at)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-[#777]">Catatan penambahan</dt>
              <dd className="mt-0.5 whitespace-pre-wrap">{record.notes || "—"}</dd>
            </div>
          </>
        )}
      </dl>

      <p className="mt-4 border-t border-[#e5e5e5] pt-3 text-xs leading-5 text-[#777]">
        Informasi surat suara dan pilihan kandidat tidak tersedia bagi Validator.
      </p>
    </aside>
  );
}

export function DptDashboard({
  election,
  records,
  stats,
}: {
  election: ElectionRecord;
  records: DptRecord[];
  stats: ParticipationStats;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [realtimeStatus, setRealtimeStatus] = useState("Menghubungkan");
  const [search, setSearch] = useState("");
  const [cohortFilter, setCohortFilter] = useState("ALL");
  const [facultyFilter, setFacultyFilter] = useState("ALL");
  const [studyProgramFilter, setStudyProgramFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`validator-election-dpt-${election.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "election_dpt",
          filter: `election_id=eq.${election.id}`,
        },
        () => router.refresh()
      )
      .subscribe((status) => {
        setRealtimeStatus(
          status === "SUBSCRIBED"
            ? "Live"
            : status === "CHANNEL_ERROR" || status === "TIMED_OUT"
              ? "Realtime terputus · gunakan Muat ulang"
              : "Menghubungkan"
        );
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [election.id, router]);

  const cohorts = useMemo(
    () =>
      [...new Set(records.flatMap((record) => (record.cohort_year ? [record.cohort_year] : [])))].sort(
        (left, right) => right - left
      ),
    [records]
  );
  const faculties = useMemo(
    () =>
      [...new Set(records.flatMap((record) => (record.faculty ? [record.faculty] : [])))].sort(
        (left, right) => left.localeCompare(right, "id")
      ),
    [records]
  );
  const studyPrograms = useMemo(
    () =>
      [...new Set(records.flatMap((record) => (record.study_program ? [record.study_program] : [])))].sort(
        (left, right) => left.localeCompare(right, "id")
      ),
    [records]
  );

  const filteredRecords = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("id");
    return records.filter((record) => {
      const matchesSearch =
        !normalizedSearch ||
        record.nim.includes(normalizedSearch) ||
        record.full_name.toLocaleLowerCase("id").includes(normalizedSearch);
      const matchesCohort =
        cohortFilter === "ALL" ||
        (cohortFilter === "__NULL__"
          ? record.cohort_year === null
          : String(record.cohort_year) === cohortFilter);
      const matchesFaculty =
        facultyFilter === "ALL" ||
        (facultyFilter === "__NULL__"
          ? record.faculty === null
          : record.faculty === facultyFilter);
      const matchesStudyProgram =
        studyProgramFilter === "ALL" ||
        (studyProgramFilter === "__NULL__"
          ? record.study_program === null
          : record.study_program === studyProgramFilter);
      const matchesSource =
        sourceFilter === "ALL" || record.source === sourceFilter;
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "VOTED" && record.voted_at !== null) ||
        (statusFilter === "UNVOTED" && record.voted_at === null);

      return (
        matchesSearch &&
        matchesCohort &&
        matchesFaculty &&
        matchesStudyProgram &&
        matchesSource &&
        matchesStatus
      );
    });
  }, [
    cohortFilter,
    facultyFilter,
    records,
    search,
    sourceFilter,
    statusFilter,
    studyProgramFilter,
  ]);

  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleRecords = filteredRecords.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );
  const selectedRecord = records.find((record) => record.id === selectedId);
  function refresh() {
    startRefresh(() => router.refresh());
  }

  function updateFilter<T extends string>(
    setter: (value: T) => void,
    value: T
  ) {
    setter(value);
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <section aria-label="Ringkasan turnout" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total DPT" value={stats.total_dpt} />
        <StatCard label="Sudah memilih" value={stats.voted_count} />
        <StatCard label="Belum memilih" value={stats.unvoted_count} />
        <StatCard label="Turnout" value={`${Number(stats.turnout_percent).toFixed(2)}%`} />
        <StatCard
          label="DPT susulan"
          value={stats.validator_added_count + stats.admin_added_count}
        />
      </section>

      <section className="border border-[#d5d5d5] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Daftar Pemilih Tetap</h2>
            <p className="mt-1 text-xs text-[#777]">
              {records.length} baris · {stats.import_count} impor awal ·{" "}
              {stats.validator_added_count} susulan Validator ·{" "}
              {stats.admin_added_count} susulan Admin
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span
              role="status"
              className={`text-xs ${
                realtimeStatus === "Live" ? "text-[#245c35]" : "text-[#777]"
              }`}
            >
              {realtimeStatus}
            </span>
            <button
              type="button"
              onClick={refresh}
              disabled={isRefreshing}
              className="min-h-9 border border-[#aaa] px-3 text-sm font-medium hover:bg-[#f4f4f4] disabled:opacity-60"
            >
              {isRefreshing ? "Memuat..." : "Muat ulang"}
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label htmlFor="dpt-search" className="text-xs font-medium">
            Cari NIM atau nama
            <input
              id="dpt-search"
              name="search"
              type="search"
              value={search}
              onChange={(event) => updateFilter(setSearch, event.target.value)}
              placeholder="Masukkan NIM atau nama"
              className="mt-1 min-h-10 w-full border border-[#cfcfcf] px-3 text-sm font-normal"
            />
          </label>
          <label htmlFor="dpt-filter-cohort" className="text-xs font-medium">
            Angkatan
            <select
              id="dpt-filter-cohort"
              name="cohort"
              value={cohortFilter}
              onChange={(event) => updateFilter(setCohortFilter, event.target.value)}
              className="mt-1 min-h-10 w-full border border-[#cfcfcf] bg-white px-3 text-sm font-normal"
            >
              <option value="ALL">Semua angkatan</option>
              {records.some((record) => record.cohort_year === null) && (
                <option value="__NULL__">Tidak tercantum</option>
              )}
              {cohorts.map((cohort) => (
                <option key={cohort} value={cohort}>
                  {cohort}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor="dpt-filter-faculty" className="text-xs font-medium">
            Fakultas
            <select
              id="dpt-filter-faculty"
              name="faculty"
              value={facultyFilter}
              onChange={(event) => updateFilter(setFacultyFilter, event.target.value)}
              className="mt-1 min-h-10 w-full border border-[#cfcfcf] bg-white px-3 text-sm font-normal"
            >
              <option value="ALL">Semua fakultas</option>
              {records.some((record) => record.faculty === null) && (
                <option value="__NULL__">Tidak tercantum</option>
              )}
              {faculties.map((faculty) => (
                <option key={faculty} value={faculty}>
                  {faculty}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor="dpt-filter-prodi" className="text-xs font-medium">
            Program studi
            <select
              id="dpt-filter-prodi"
              name="study_program"
              value={studyProgramFilter}
              onChange={(event) =>
                updateFilter(setStudyProgramFilter, event.target.value)
              }
              className="mt-1 min-h-10 w-full border border-[#cfcfcf] bg-white px-3 text-sm font-normal"
            >
              <option value="ALL">Semua program studi</option>
              {records.some((record) => record.study_program === null) && (
                <option value="__NULL__">Tidak tercantum</option>
              )}
              {studyPrograms.map((studyProgram) => (
                <option key={studyProgram} value={studyProgram}>
                  {studyProgram}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor="dpt-filter-source" className="text-xs font-medium">
            Sumber DPT
            <select
              id="dpt-filter-source"
              name="source"
              value={sourceFilter}
              onChange={(event) => {
                setSourceFilter(event.target.value as SourceFilter);
                setPage(1);
              }}
              className="mt-1 min-h-10 w-full border border-[#cfcfcf] bg-white px-3 text-sm font-normal"
            >
              <option value="ALL">Semua sumber</option>
              <option value="IMPORT">Impor awal</option>
              <option value="VALIDATOR_ADDED">Susulan Validator</option>
              <option value="ADMIN_ADDED">Susulan Admin</option>
            </select>
          </label>
          <label htmlFor="dpt-filter-status" className="text-xs font-medium">
            Status memilih
            <select
              id="dpt-filter-status"
              name="status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as StatusFilter);
                setPage(1);
              }}
              className="mt-1 min-h-10 w-full border border-[#cfcfcf] bg-white px-3 text-sm font-normal"
            >
              <option value="ALL">Semua status</option>
              <option value="UNVOTED">Belum Memilih</option>
              <option value="VOTED">Sudah Memilih</option>
            </select>
          </label>
        </div>

        {records.length === 0 ? (
          <div className="mt-4 border border-[#e5e5e5] bg-[#fafafa] p-5">
            <h3 className="font-semibold">Belum ada data DPT</h3>
            <p className="mt-1 text-sm leading-5 text-[#666]">
              Admin perlu mengimpor DPT awal atau Validator dapat menambahkan
              pemilih susulan jika periode berstatus DRAFT/OPEN.
            </p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <p className="mt-4 border border-[#e5e5e5] px-4 py-8 text-center text-sm text-[#666]">
            Tidak ada baris DPT yang sesuai dengan pencarian dan filter.
          </p>
        ) : (
          <>
            <div className="mt-4 overflow-x-auto border border-[#dedede]">
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead className="bg-[#ededed] text-xs">
                  <tr>
                    <th scope="col" className="px-3 py-3">Nama / NIM</th>
                    <th scope="col" className="px-3 py-3">Fakultas / Prodi</th>
                    <th scope="col" className="px-3 py-3">Angkatan</th>
                    <th scope="col" className="px-3 py-3">Sumber</th>
                    <th scope="col" className="px-3 py-3">Status memilih</th>
                    <th scope="col" className="px-3 py-3">Ditambahkan</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRecords.map((record) => (
                    <tr
                      key={record.id}
                      className={`border-t border-[#e5e5e5] ${
                        selectedId === record.id ? "bg-[#f4f4f4]" : "bg-white"
                      }`}
                    >
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedId(record.id)}
                          aria-pressed={selectedId === record.id}
                          className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
                        >
                          <span className="block font-semibold">{record.full_name}</span>
                          <span className="mt-0.5 block text-xs text-[#666]">
                            {record.nim}
                          </span>
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <span className="block">{record.faculty || "—"}</span>
                        <span className="mt-0.5 block text-xs text-[#666]">
                          {record.study_program || "—"}
                        </span>
                      </td>
                      <td className="px-3 py-3">{record.cohort_year ?? "—"}</td>
                      <td className="px-3 py-3">{sourceLabel(record.source)}</td>
                      <td className="px-3 py-3">
                        <StatusBadge votedAt={record.voted_at} />
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {record.source === "IMPORT" ? "—" : formatDate(record.added_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-xs text-[#666]">
                Menampilkan {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, filteredRecords.length)} dari{" "}
                {filteredRecords.length} hasil
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                  className="min-h-9 border border-[#aaa] px-3 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Sebelumnya
                </button>
                <span className="text-xs">
                  {currentPage} / {pageCount}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= pageCount}
                  onClick={() => setPage(currentPage + 1)}
                  className="min-h-9 border border-[#aaa] px-3 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {selectedRecord && <DptDetails record={selectedRecord} />}

      <AddDptForm election={election} records={records} />

      <p className="text-xs leading-5 text-[#777]">
        Aplikasi Validator tidak menyediakan penghapusan/koreksi DPT dan tidak
        menampilkan surat suara. Penambahan DPT susulan dicatat oleh database
        beserta petugas dan alasan.
      </p>
    </div>
  );
}
