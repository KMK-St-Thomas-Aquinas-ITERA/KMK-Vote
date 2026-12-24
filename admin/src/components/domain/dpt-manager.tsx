"use client";

import {
  useActionState,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  Check,
  CircleAlert,
  Download,
  FileSpreadsheet,
  Info,
  LockKeyhole,
  Plus,
  RotateCcw,
  Search,
  Upload,
  UserCheck,
  Users,
  Vote,
  X,
} from "lucide-react";
import { addDptVoterAction, importDptBatchAction } from "@/lib/actions";
import {
  DPT_CSV_TEMPLATE,
  parseDptCsv,
  type DptCsvParseResult,
} from "@/lib/domain/dpt-csv";
import type {
  ActionState,
  DptSource,
  DptVoter,
  ElectionStatus,
} from "@/lib/domain/types";
import {
  Badge,
  Banner,
  Button,
  Card,
  Input,
  PageHeading,
  Select,
  Table,
  Textarea,
} from "@/components/ui";

const PAGE_SIZE = 20;
const initialFormState: ActionState = {};

function sourceLabel(source: DptSource): string {
  if (source === "VALIDATOR_ADDED") return "Validator";
  if (source === "ADMIN_ADDED") return "Admin";
  return "Impor";
}

function downloadTemplate() {
  const blob = new Blob([`\uFEFF${DPT_CSV_TEMPLATE}`], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "template-dpt-sora-kmk.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

export function DptManager({
  electionId,
  electionStatus,
  electionName,
  voters,
}: {
  electionId: string;
  electionStatus: ElectionStatus;
  electionName: string;
  voters: DptVoter[];
}) {
  const canBulkImport = electionStatus === "DRAFT";
  const canAddSusulan =
    electionStatus === "DRAFT" || electionStatus === "OPEN";

  const [query, setQuery] = useState("");
  const [cohortFilter, setCohortFilter] = useState("ALL");
  const [facultyFilter, setFacultyFilter] = useState("ALL");
  const [prodiFilter, setProdiFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const importDialogRef = useRef<HTMLDialogElement>(null);
  const importTitleId = useId();
  const fileInputId = useId();
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<DptCsvParseResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [isImporting, startImportTransition] = useTransition();

  const addDialogRef = useRef<HTMLDialogElement>(null);
  const addTitleId = useId();
  const addAction = addDptVoterAction.bind(null, electionId);
  const [addState, addFormAction, isAdding] = useActionState(
    addAction,
    initialFormState,
  );
  const [addFormKey, setAddFormKey] = useState(0);

  const summary = useMemo(() => {
    let voted = 0;
    let imported = 0;
    let validatorAdded = 0;
    let adminAdded = 0;
    for (const v of voters) {
      if (v.voterStatus === "VOTED") voted += 1;
      if (v.source === "IMPORT") imported += 1;
      if (v.source === "VALIDATOR_ADDED") validatorAdded += 1;
      if (v.source === "ADMIN_ADDED") adminAdded += 1;
    }
    return {
      total: voters.length,
      voted,
      unvoted: voters.length - voted,
      imported,
      susulan: validatorAdded + adminAdded,
      validatorAdded,
      adminAdded,
    };
  }, [voters]);

  const cohorts = useMemo(() => {
    return Array.from(
      new Set(
        voters
          .map((v) => v.cohortYear)
          .filter((year): year is number => year !== null),
      ),
    ).sort((a, b) => a - b);
  }, [voters]);

  const faculties = useMemo(() => {
    return Array.from(
      new Set(
        voters
          .map((v) => v.faculty)
          .filter((val): val is string => Boolean(val)),
      ),
    ).sort((a, b) => a.localeCompare(b));
  }, [voters]);

  const prodis = useMemo(() => {
    return Array.from(
      new Set(
        voters
          .filter(
            (v) => facultyFilter === "ALL" || v.faculty === facultyFilter,
          )
          .map((v) => v.studyProgram)
          .filter((val): val is string => Boolean(val)),
      ),
    ).sort((a, b) => a.localeCompare(b));
  }, [voters, facultyFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return voters.filter((voter) => {
      if (
        q &&
        !voter.nim.toLowerCase().includes(q) &&
        !voter.fullName.toLowerCase().includes(q) &&
        !(voter.emailNormalized ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (
        cohortFilter !== "ALL" &&
        String(voter.cohortYear ?? "") !== cohortFilter
      ) {
        return false;
      }
      if (facultyFilter !== "ALL" && (voter.faculty ?? "") !== facultyFilter) {
        return false;
      }
      if (prodiFilter !== "ALL" && (voter.studyProgram ?? "") !== prodiFilter) {
        return false;
      }
      if (sourceFilter !== "ALL" && voter.source !== sourceFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && voter.voterStatus !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [
    voters,
    query,
    cohortFilter,
    facultyFilter,
    prodiFilter,
    sourceFilter,
    statusFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const hasActiveFilter =
    query.trim().length > 0 ||
    cohortFilter !== "ALL" ||
    facultyFilter !== "ALL" ||
    prodiFilter !== "ALL" ||
    sourceFilter !== "ALL" ||
    statusFilter !== "ALL";

  function resetFilters() {
    setQuery("");
    setCohortFilter("ALL");
    setFacultyFilter("ALL");
    setProdiFilter("ALL");
    setSourceFilter("ALL");
    setStatusFilter("ALL");
    setPage(1);
  }

  function openImportDialog() {
    setImportError(null);
    setImportSuccess(null);
    setImportFileName(null);
    setParseResult(null);
    importDialogRef.current?.showModal();
  }

  function closeImportDialog() {
    if (isImporting) return;
    importDialogRef.current?.close();
  }

  async function handleCsvSelected(event: React.ChangeEvent<HTMLInputElement>) {
    setImportError(null);
    setImportSuccess(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv") && !file.type.includes("csv")) {
      setImportError(
        "Pilih file berformat .csv. Jika file masih .xlsx, ekspor ke CSV (UTF-8) terlebih dahulu.",
      );
      event.target.value = "";
      return;
    }

    const content = await file.text();
    const parsed = parseDptCsv(content);
    setImportFileName(file.name);
    setParseResult(parsed);

    if (parsed.missingRequiredColumns.length > 0) {
      setImportError(
        `Kolom wajib tidak ditemukan: ${parsed.missingRequiredColumns.join(", ")}. Gunakan template CSV yang disediakan.`,
      );
    }
  }

  function handleImportSubmit() {
    if (!parseResult || parseResult.rows.length === 0) return;
    setImportError(null);
    setImportSuccess(null);

    startImportTransition(async () => {
      const result = await importDptBatchAction(electionId, parseResult.rows);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      setImportSuccess(
        `Berhasil mengimpor ${result.insertedRows} dari ${result.receivedRows} baris DPT` +
          (result.skippedRows > 0
            ? ` (${result.skippedRows} dilewati karena NIM sudah terdaftar).`
            : "."),
      );
      setParseResult(null);
      setImportFileName(null);
    });
  }

  function openAddDialog() {
    setAddFormKey((k) => k + 1);
    addDialogRef.current?.showModal();
  }

  function closeAddDialog() {
    if (isAdding) return;
    addDialogRef.current?.close();
  }

  return (
    <>
      <PageHeading
        eyebrow="Daftar Pemilih Tetap"
        title="Manajemen DPT"
        description={`Kelola mahasiswa yang berhak memilih pada ${electionName}. Pencocokan otomatis memakai 9 digit NIM tanpa menyimpan kolom Agama.`}
        actions={
          <>
            {canBulkImport && (
              <Button variant="secondary" onClick={openImportDialog}>
                <Upload size={15} aria-hidden="true" />
                <span>Impor CSV DPT</span>
              </Button>
            )}
            {canAddSusulan && (
              <Button onClick={openAddDialog}>
                <Plus size={15} aria-hidden="true" />
                <span>Tambah DPT Susulan</span>
              </Button>
            )}
          </>
        }
      />

      {electionStatus === "OPEN" && (
        <Banner tone="info" icon={<Info size={16} />}>
          Impor massal DPT awal dikunci karena periode berstatus OPEN. Anda
          masih dapat menambahkan mahasiswa ke DPT susulan (
          <code className="code-pill">ADMIN_ADDED</code>) dan setiap penambahan
          tercatat di Audit Log.
        </Banner>
      )}
      {(electionStatus === "CLOSED" || electionStatus === "LOCKED") && (
        <Banner tone="info" icon={<LockKeyhole size={16} />}>
          Daftar DPT bersifat baca saja karena periode berstatus{" "}
          {electionStatus}. Penambahan atau perubahan DPT sudah dihentikan.
        </Banner>
      )}

      <Banner tone="info" icon={<Info size={16} />}>
        Baris DPT yang sudah memilih (<code className="code-pill">VOTED</code>)
        bersifat final dan tidak dapat diubah. Fitur koreksi data DPT yang
        belum memilih saat ini menunggu penambahan RPC{" "}
        <code className="code-pill">update_dpt_voter</code> pada database.
      </Banner>

      <div className="grid-4">
        <Card className="stat-card stat-card-brand">
          <div className="stat-card-head">
            <span>Total DPT</span>
            <span className="stat-icon">
              <Users size={18} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{summary.total}</strong>
          <span className="stat-hint">Denominator resmi turnout periode</span>
        </Card>

        <Card className="stat-card stat-card-emerald">
          <div className="stat-card-head">
            <span>Sudah memilih</span>
            <span className="stat-icon stat-icon-success">
              <Vote size={18} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{summary.voted}</strong>
          <span className="stat-hint">Status VOTED (voted_at terisi)</span>
        </Card>

        <Card className="stat-card stat-card-amber">
          <div className="stat-card-head">
            <span>Belum memilih</span>
            <span className="stat-icon stat-icon-warning">
              <UserCheck size={18} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{summary.unvoted}</strong>
          <span className="stat-hint">Status BELUM_MEMILIH</span>
        </Card>

        <Card className="stat-card stat-card-teal">
          <div className="stat-card-head">
            <span>DPT susulan</span>
            <span className="stat-icon stat-icon-teal">
              <FileSpreadsheet size={18} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{summary.susulan}</strong>
          <span className="stat-hint">
            Validator: {summary.validatorAdded} · Admin: {summary.adminAdded}
          </span>
        </Card>
      </div>

      <div className="data-card section-gap">
        <search className="data-card-toolbar dpt-toolbar" aria-label="Filter DPT">
          <div className="field search">
            <label className="field-label" htmlFor="dpt-search">
              Cari NIM / Nama
            </label>
            <div className="search-wrap">
              <Search size={16} className="search-icon" aria-hidden="true" />
              <input
                id="dpt-search"
                type="search"
                className="input"
                placeholder="NIM 9 digit, nama, atau email..."
                autoCorrect="off"
                spellCheck={false}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <Select
            label="Angkatan"
            id="dpt-cohort-filter"
            value={cohortFilter}
            onChange={(event) => {
              setCohortFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Semua</option>
            {cohorts.map((year) => (
              <option key={year} value={String(year)}>
                {year}
              </option>
            ))}
          </Select>

          <Select
            label="Fakultas"
            id="dpt-faculty-filter"
            value={facultyFilter}
            onChange={(event) => {
              setFacultyFilter(event.target.value);
              setProdiFilter("ALL");
              setPage(1);
            }}
          >
            <option value="ALL">Semua</option>
            {faculties.map((faculty) => (
              <option key={faculty} value={faculty}>
                {faculty}
              </option>
            ))}
          </Select>

          <Select
            label="Prodi"
            id="dpt-prodi-filter"
            value={prodiFilter}
            onChange={(event) => {
              setProdiFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Semua</option>
            {prodis.map((prodi) => (
              <option key={prodi} value={prodi}>
                {prodi}
              </option>
            ))}
          </Select>

          <Select
            label="Sumber DPT"
            id="dpt-source-filter"
            value={sourceFilter}
            onChange={(event) => {
              setSourceFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Semua</option>
            <option value="IMPORT">Impor Awal</option>
            <option value="VALIDATOR_ADDED">Susulan Validator</option>
            <option value="ADMIN_ADDED">Susulan Admin</option>
          </Select>

          <Select
            label="Status"
            id="dpt-status-filter"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Semua</option>
            <option value="BELUM_MEMILIH">Belum memilih</option>
            <option value="VOTED">Sudah memilih</option>
          </Select>

          {hasActiveFilter && (
            <Button variant="secondary" onClick={resetFilters}>
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </search>

        <Table label="Daftar Pemilih Tetap">
          <thead>
            <tr>
              <th style={{ width: 130 }}>NIM</th>
              <th>Nama & Program Studi</th>
              <th className="cell-center" style={{ width: 100 }}>
                Angkatan
              </th>
              <th className="cell-center" style={{ width: 130 }}>
                Sumber
              </th>
              <th className="cell-center" style={{ width: 145 }}>
                Status
              </th>
              <th>Catatan / Waktu</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="cell-empty">
                  {hasActiveFilter
                    ? "Tidak ada pemilih DPT yang cocok dengan filter saat ini."
                    : "Belum ada data DPT pada periode ini."}
                </td>
              </tr>
            ) : (
              pageItems.map((voter) => (
                <tr key={voter.id}>
                  <td className="tabular-nums">
                    <span className="cell-primary">{voter.nim}</span>
                    {voter.gender && (
                      <span className="cell-sub">{voter.gender}</span>
                    )}
                  </td>
                  <td>
                    <span className="cell-primary">{voter.fullName}</span>
                    <span className="cell-sub">
                      {[voter.faculty, voter.studyProgram]
                        .filter(Boolean)
                        .join(" · ") || "Fakultas / Prodi belum diisi"}
                    </span>
                  </td>
                  <td className="cell-center tabular-nums">
                    {voter.cohortYear ?? "—"}
                  </td>
                  <td className="cell-center">
                    <Badge status={voter.source}>
                      {sourceLabel(voter.source)}
                    </Badge>
                  </td>
                  <td className="cell-center">
                    <Badge status={voter.voterStatus}>
                      {voter.voterStatus === "VOTED"
                        ? "VOTED"
                        : "Belum memilih"}
                    </Badge>
                  </td>
                  <td>
                    {voter.notes ? (
                      <span className="cell-primary" style={{ fontWeight: 500 }}>
                        {voter.notes}
                      </span>
                    ) : (
                      <span className="muted">—</span>
                    )}
                    <span className="cell-sub tabular-nums">
                      {voter.votedAt
                        ? `Memilih: ${voter.votedAt}`
                        : `Masuk DPT: ${voter.addedAt}`}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </Table>

        <div className="data-card-footer">
          <span>
            Menampilkan {pageItems.length} dari {filtered.length} pemilih DPT
          </span>
          <div className="pagination-controls">
            <Button
              variant="secondary"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            >
              Sebelumnya
            </Button>
            <span className="tabular-nums">
              Hal {safePage} / {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      </div>

      {/* Modal Impor CSV DPT */}
      <dialog
        ref={importDialogRef}
        className="modal-dialog modal-dialog-wide"
        aria-labelledby={importTitleId}
        onCancel={(event) => {
          if (isImporting) event.preventDefault();
        }}
      >
        <div className="modal-header">
          <div className="modal-icon" aria-hidden="true">
            <FileSpreadsheet size={22} />
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Tutup dialog impor"
            disabled={isImporting}
            onClick={closeImportDialog}
          >
            <X size={18} />
          </button>
        </div>

        <h1 id={importTitleId}>Impor CSV DPT awal</h1>
        <p className="muted">
          Unggah daftar mahasiswa berformat CSV (UTF-8) dengan kolom wajib{" "}
          <code className="code-pill">nim</code> (9 digit) dan{" "}
          <code className="code-pill">full_name</code>. Kolom{" "}
          <strong>Agama</strong> otomatis diabaikan dan tidak pernah disimpan.
        </p>

        <div className="dpt-dropzone">
          <div>
            <strong>{importFileName ?? "Pilih file CSV DPT"}</strong>
            <span className="field-hint">
              Kolom opsional: faculty, study_program, gender (L/P), cohort_year.
              Mendukung pemisah koma (,) atau titik koma (;).
            </span>
          </div>
          <div className="heading-actions">
            <Button variant="secondary" size="sm" onClick={downloadTemplate}>
              <Download size={14} aria-hidden="true" />
              <span>Template CSV</span>
            </Button>
            <label
              htmlFor={fileInputId}
              className="button button-primary button-sm"
              style={{ cursor: "pointer" }}
            >
              <Upload size={14} aria-hidden="true" />
              <span>Pilih CSV</span>
            </label>
            <input
              id={fileInputId}
              type="file"
              accept=".csv,text/csv"
              className="upload-file-input"
              onChange={handleCsvSelected}
            />
          </div>
        </div>

        {importError && (
          <Banner tone="error" icon={<CircleAlert size={16} />}>
            {importError}
          </Banner>
        )}

        {importSuccess && (
          <Banner tone="success" icon={<Check size={16} />}>
            {importSuccess}
          </Banner>
        )}

        {parseResult && parseResult.missingRequiredColumns.length === 0 && (
          <div className="dpt-preview-box">
            <div className="dpt-preview-stats">
              <span>
                Total baris: <strong>{parseResult.totalDataRows}</strong>
              </span>
              <span>
                Siap diimpor: <strong>{parseResult.rows.length}</strong>
              </span>
              <span>
                Dilewati/invalid: <strong>{parseResult.issues.length}</strong>
              </span>
              <span>
                Delimiter: <strong>&ldquo;{parseResult.delimiter}&rdquo;</strong>
              </span>
            </div>

            {parseResult.strippedAgamaColumn && (
              <Banner tone="warning" icon={<Info size={16} />}>
                Kolom Agama/Religion terdeteksi di CSV dan{" "}
                <strong>otomatis disaring</strong> sehingga tidak dikirim ke
                database.
              </Banner>
            )}

            {parseResult.issues.length > 0 && (
              <div className="dpt-issue-list">
                <strong>Catatan baris bermasalah (maks. 5 ditampilkan):</strong>
                <ul>
                  {parseResult.issues.slice(0, 5).map((issue) => (
                    <li key={`${issue.rowNumber}-${issue.nim}`}>
                      Baris {issue.rowNumber} ({issue.nim}): {issue.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="modal-actions">
          <Button
            variant="secondary"
            disabled={isImporting}
            onClick={closeImportDialog}
          >
            Tutup
          </Button>
          <Button
            disabled={
              isImporting || !parseResult || parseResult.rows.length === 0
            }
            onClick={handleImportSubmit}
          >
            {isImporting
              ? "Mengimpor..."
              : `Impor ${parseResult?.rows.length ?? 0} baris`}
          </Button>
        </div>
      </dialog>

      {/* Modal Tambah DPT Susulan */}
      <dialog
        ref={addDialogRef}
        className="modal-dialog modal-dialog-wide"
        aria-labelledby={addTitleId}
        onCancel={(event) => {
          if (isAdding) event.preventDefault();
        }}
      >
        <div className="modal-header">
          <div className="modal-icon" aria-hidden="true">
            <Plus size={22} />
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Tutup dialog tambah DPT"
            disabled={isAdding}
            onClick={closeAddDialog}
          >
            <X size={18} />
          </button>
        </div>

        <h1 id={addTitleId}>Tambah DPT susulan</h1>
        <p className="muted">
          Data akan dicatat dengan sumber{" "}
          <code className="code-pill">ADMIN_ADDED</code> dan otomatis masuk ke
          Audit Log.
        </p>

        <form key={addFormKey} action={addFormAction} className="form-grid">
          {addState.error && (
            <Banner tone="error" icon={<CircleAlert size={16} />}>
              {addState.error}
            </Banner>
          )}
          {addState.success && (
            <Banner tone="success" icon={<Check size={16} />}>
              {addState.success}
            </Banner>
          )}

          <div className="form-row-2">
            <Input
              name="nim"
              label="NIM (9 digit)"
              inputMode="numeric"
              pattern="[0-9]{9}"
              maxLength={9}
              placeholder="Contoh: 123140023"
              required
            />
            <Input
              name="fullName"
              label="Nama lengkap"
              placeholder="Contoh: Maria Lestari"
              required
            />
          </div>

          <div className="form-row-2">
            <Input
              name="faculty"
              label="Fakultas (opsional)"
              placeholder="Contoh: FTI"
            />
            <Input
              name="studyProgram"
              label="Program studi (opsional)"
              placeholder="Contoh: Teknik Informatika"
            />
          </div>

          <div className="form-row-2">
            <Select name="gender" label="Jenis kelamin (opsional)" defaultValue="">
              <option value="">Tidak dicantumkan</option>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </Select>
            <Input
              name="cohortYear"
              label="Angkatan (opsional)"
              type="number"
              min={2014}
              max={2100}
              inputMode="numeric"
              placeholder="Contoh: 2024"
            />
          </div>

          <Textarea
            name="notes"
            label="Catatan / alasan penambahan (opsional untuk Admin)"
            placeholder="Contoh: Telah diverifikasi KTM dan status aktif KMK"
          />

          <div className="modal-actions">
            <Button
              variant="secondary"
              disabled={isAdding}
              onClick={closeAddDialog}
            >
              Tutup
            </Button>
            <Button type="submit" disabled={isAdding}>
              {isAdding ? "Menyimpan..." : "Simpan ke DPT"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
