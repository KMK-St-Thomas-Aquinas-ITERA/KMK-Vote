"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { routes } from "@/lib/routes";
import { assertActiveAdmin } from "@/lib/auth";
import {
  addCandidate,
  addDptVoter,
  addPosition,
  createElection,
  deleteCandidate,
  deleteDptVoter,
  deleteElection,
  deletePosition,
  exportParticipantsCsv,
  exportResultsCsv,
  importDptBatch,
  manageStaff,
  transitionElection,
  updateCandidate,
  updateDptVoter,
  updateElection,
  updatePosition,
  type CandidateInput,
} from "@/lib/data/admin-repository";
import type {
  ActionState,
  CsvDownloadResult,
  DptGender,
  DptImportResult,
  DptImportRowInput,
  StaffRole,
  TransitionResult,
} from "@/lib/domain/types";

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function required(formData: FormData, key: string, label: string): string {
  const value = text(formData, key);
  if (!value) throw new Error(`${label} wajib diisi.`);
  return value;
}

function optionalPositiveInt(
  formData: FormData,
  key: string,
  label: string,
): number | undefined {
  const raw = text(formData, key);
  if (!raw) return undefined;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${label} harus berupa bilangan bulat minimal 1.`);
  }
  return parsed;
}

function optionalCohortYear(formData: FormData, key: string): number | null {
  const raw = text(formData, key);
  if (!raw) return null;
  if (!/^[0-9]{4}$/.test(raw)) {
    throw new Error("Angkatan harus berupa 4 digit tahun (mis. 2024).");
  }
  const year = Number(raw);
  if (year < 2014 || year > 2100) {
    throw new Error("Angkatan harus berada di antara 2014 dan 2100.");
  }
  return year;
}

function optionalGender(formData: FormData, key: string): DptGender | null {
  const raw = text(formData, key).toUpperCase();
  if (!raw) return null;
  if (raw === "L" || raw === "P") return raw;
  throw new Error("Jenis kelamin harus L atau P.");
}

function optionalScheduledOpenAt(formData: FormData, key: string): string | null {
  const raw = text(formData, key);
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(raw)) {
    throw new Error("Format jadwal buka otomatis tidak valid.");
  }
  const isoWithWib = raw.length === 16 ? `${raw}:00+07:00` : `${raw}+07:00`;
  const parsed = new Date(isoWithWib);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Tanggal dan jam jadwal buka otomatis tidak valid.");
  }
  return parsed.toISOString();
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function candidateInput(
  formData: FormData,
  includeActive: boolean,
): CandidateInput {
  const rawPhotoPath = text(formData, "photoPath");
  return {
    name: required(formData, "name", "Nama kandidat"),
    number: optionalPositiveInt(formData, "number", "Nomor urut"),
    profile: text(formData, "profile"),
    vision: text(formData, "vision"),
    mission: text(formData, "mission"),
    workProgram: text(formData, "workProgram"),
    photoPath: rawPhotoPath || undefined,
    removePhoto: formData.get("removePhoto") === "true",
    isActive: includeActive ? formData.get("isActive") === "on" : true,
  };
}

export async function createElectionAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let createdId: string | undefined;
  try {
    const admin = await assertActiveAdmin();
    const election = await createElection(
      required(formData, "name", "Nama periode"),
      required(formData, "academicYear", "Tahun akademik"),
      admin.userId,
      optionalScheduledOpenAt(formData, "scheduledOpenAt"),
    );
    createdId = election.id;
  } catch (error) {
    return { error: errorMessage(error, "Gagal membuat periode baru.") };
  }

  revalidatePath(routes.dashboard);
  revalidatePath(routes.periode.list);
  revalidatePath(routes.audit);
  redirect(routes.periode.detail(createdId));
}

export async function updateElectionAction(
  id: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertActiveAdmin();
    await updateElection(
      id,
      required(formData, "name", "Nama periode"),
      required(formData, "academicYear", "Tahun akademik"),
      optionalScheduledOpenAt(formData, "scheduledOpenAt"),
    );
  } catch (error) {
    return { error: errorMessage(error, "Gagal memperbarui periode.") };
  }

  revalidatePath(routes.dashboard);
  revalidatePath(routes.periode.list);
  revalidatePath(routes.periode.detail(id), "layout");
  revalidatePath(routes.audit);
  redirect(routes.periode.detail(id));
}

export async function deleteElectionAction(
  id: string,
  reason: string,
): Promise<TransitionResult> {
  try {
    await assertActiveAdmin();
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      return {
        ok: false,
        error: "Alasan penghapusan periode wajib diisi (minimal 3 karakter).",
      };
    }
    await deleteElection(id, trimmedReason);
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal menghapus periode pemilihan."),
    };
  }

  revalidatePath(routes.dashboard);
  revalidatePath(routes.periode.list);
  revalidatePath(routes.audit);
  return { ok: true };
}

export async function transitionElectionAction(
  id: string,
  status: "OPEN" | "CLOSED" | "LOCKED",
): Promise<TransitionResult> {
  try {
    await assertActiveAdmin();
    await transitionElection(id, status);
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal mengubah status periode."),
    };
  }

  revalidatePath("/", "layout");
  revalidatePath(routes.dashboard);
  revalidatePath(routes.periode.list);
  revalidatePath(routes.periode.detail(id), "layout");
  revalidatePath(routes.audit);
  return { ok: true };
}

export async function createPositionAction(
  electionId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await assertActiveAdmin();
    const displayOrder = optionalPositiveInt(
      formData,
      "displayOrder",
      "Urutan tampil",
    );
    if (displayOrder === undefined) {
      return { error: "Urutan tampil wajib diisi." };
    }
    await addPosition(
      electionId,
      required(formData, "name", "Nama jabatan"),
      displayOrder,
      admin.userId,
    );
  } catch (error) {
    return { error: errorMessage(error, "Gagal menambahkan jabatan.") };
  }

  revalidatePath(routes.periode.detail(electionId), "layout");
  revalidatePath(routes.periode.jabatan(electionId));
  revalidatePath(routes.audit);
  redirect(routes.periode.jabatan(electionId));
}

export async function updatePositionAction(
  electionId: string,
  positionId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertActiveAdmin();
    const displayOrder = optionalPositiveInt(
      formData,
      "displayOrder",
      "Urutan tampil",
    );
    if (displayOrder === undefined) {
      return { error: "Urutan tampil wajib diisi." };
    }
    await updatePosition(
      electionId,
      positionId,
      required(formData, "name", "Nama jabatan"),
      displayOrder,
      formData.get("isActive") === "on",
    );
  } catch (error) {
    return { error: errorMessage(error, "Gagal memperbarui jabatan.") };
  }

  revalidatePath(routes.periode.detail(electionId), "layout");
  revalidatePath(routes.periode.jabatan(electionId));
  revalidatePath(routes.audit);
  redirect(routes.periode.jabatan(electionId));
}

export async function deletePositionAction(
  electionId: string,
  positionId: string,
): Promise<TransitionResult> {
  try {
    await assertActiveAdmin();
    await deletePosition(electionId, positionId);
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal menghapus jabatan."),
    };
  }

  revalidatePath(routes.periode.detail(electionId), "layout");
  revalidatePath(routes.periode.jabatan(electionId));
  revalidatePath(routes.audit);
  return { ok: true };
}

export async function createCandidateAction(
  electionId: string,
  positionId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await assertActiveAdmin();
    await addCandidate(
      electionId,
      positionId,
      candidateInput(formData, false),
      admin.userId,
    );
  } catch (error) {
    return { error: errorMessage(error, "Gagal menambahkan kandidat.") };
  }

  revalidatePath(routes.periode.detail(electionId), "layout");
  revalidatePath(routes.periode.jabatan(electionId));
  revalidatePath(routes.audit);
  redirect(routes.periode.jabatan(electionId));
}

export async function updateCandidateAction(
  electionId: string,
  positionId: string,
  candidateId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertActiveAdmin();
    await updateCandidate(
      electionId,
      positionId,
      candidateId,
      candidateInput(formData, true),
    );
  } catch (error) {
    return { error: errorMessage(error, "Gagal memperbarui kandidat.") };
  }

  revalidatePath(routes.periode.detail(electionId), "layout");
  revalidatePath(routes.periode.jabatan(electionId));
  revalidatePath(routes.audit);
  redirect(routes.periode.jabatan(electionId));
}

export async function deleteCandidateAction(
  electionId: string,
  positionId: string,
  candidateId: string,
): Promise<TransitionResult> {
  try {
    await assertActiveAdmin();
    await deleteCandidate(electionId, positionId, candidateId);
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal menghapus kandidat."),
    };
  }

  revalidatePath(routes.periode.detail(electionId), "layout");
  revalidatePath(routes.periode.jabatan(electionId));
  revalidatePath(routes.audit);
  return { ok: true };
}

export async function toggleStaffAction(
  email: string,
  role: StaffRole,
  nextIsActive: boolean,
): Promise<TransitionResult> {
  try {
    await assertActiveAdmin();
    await manageStaff(
      email,
      role,
      nextIsActive,
      nextIsActive ? "Aktifkan akses staf" : "Nonaktifkan akses staf",
    );
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal memperbarui status akses staf."),
    };
  }

  revalidatePath(routes.dashboard);
  revalidatePath(routes.validator.list);
  revalidatePath(routes.audit);
  return { ok: true };
}

export async function createStaffAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertActiveAdmin();
    const email = required(formData, "email", "Email staf").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { error: "Masukkan format email yang valid." };
    }
    const rawRole = text(formData, "role").toUpperCase();
    const role: StaffRole = rawRole === "ADMIN" ? "ADMIN" : "VALIDATOR";
    const reason = text(formData, "reason") || undefined;

    await manageStaff(email, role, true, reason);
  } catch (error) {
    return { error: errorMessage(error, "Gagal menambahkan staf.") };
  }

  revalidatePath(routes.dashboard);
  revalidatePath(routes.validator.list);
  revalidatePath(routes.audit);
  redirect(routes.validator.list);
}

export async function importDptBatchAction(
  electionId: string,
  rows: DptImportRowInput[],
): Promise<DptImportResult> {
  try {
    await assertActiveAdmin();
    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: false, error: "Tidak ada baris DPT valid untuk diimpor." };
    }

    const result = await importDptBatch(electionId, rows);

    revalidatePath(routes.dashboard);
    revalidatePath(routes.periode.detail(electionId), "layout");
    revalidatePath(routes.periode.dpt(electionId));
    revalidatePath(routes.periode.statistik(electionId));
    revalidatePath(routes.audit);

    return { ok: true, ...result };
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal mengimpor DPT."),
    };
  }
}

export async function addDptVoterAction(
  electionId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertActiveAdmin();
    const nim = required(formData, "nim", "NIM");
    if (!/^[0-9]{9}$/.test(nim)) {
      return { error: "NIM wajib berupa tepat 9 digit angka." };
    }
    const fullName = required(formData, "fullName", "Nama lengkap");
    const faculty = text(formData, "faculty") || null;
    const studyProgram = text(formData, "studyProgram") || null;
    const gender = optionalGender(formData, "gender");
    const cohortYear = optionalCohortYear(formData, "cohortYear");
    const notes = text(formData, "notes") || null;

    await addDptVoter(electionId, {
      nim,
      fullName,
      faculty,
      studyProgram,
      gender,
      cohortYear,
      notes,
    });
  } catch (error) {
    return { error: errorMessage(error, "Gagal menambahkan NIM ke DPT.") };
  }

  revalidatePath(routes.dashboard);
  revalidatePath(routes.periode.detail(electionId), "layout");
  revalidatePath(routes.periode.dpt(electionId));
  revalidatePath(routes.periode.statistik(electionId));
  revalidatePath(routes.audit);

  return { success: "Mahasiswa berhasil ditambahkan ke DPT." };
}

export async function updateDptVoterAction(
  electionId: string,
  dptId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertActiveAdmin();
    const fullName = required(formData, "fullName", "Nama lengkap");
    const faculty = text(formData, "faculty") || null;
    const studyProgram = text(formData, "studyProgram") || null;
    const gender = optionalGender(formData, "gender");
    const cohortYear = optionalCohortYear(formData, "cohortYear");
    const notes = text(formData, "notes") || null;
    const reason = text(formData, "reason") || null;

    await updateDptVoter(dptId, {
      fullName,
      faculty,
      studyProgram,
      gender,
      cohortYear,
      notes,
      reason,
    });
  } catch (error) {
    return { error: errorMessage(error, "Gagal mengoreksi data DPT.") };
  }

  revalidatePath(routes.dashboard);
  revalidatePath(routes.periode.detail(electionId), "layout");
  revalidatePath(routes.periode.dpt(electionId));
  revalidatePath(routes.periode.statistik(electionId));
  revalidatePath(routes.audit);

  return { success: "Data DPT berhasil diperbarui." };
}

export async function deleteDptVoterAction(
  electionId: string,
  dptId: string,
  reason?: string,
): Promise<TransitionResult> {
  try {
    await assertActiveAdmin();
    await deleteDptVoter(dptId, reason);
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal menghapus data DPT."),
    };
  }

  revalidatePath(routes.dashboard);
  revalidatePath(routes.periode.detail(electionId), "layout");
  revalidatePath(routes.periode.dpt(electionId));
  revalidatePath(routes.periode.statistik(electionId));
  revalidatePath(routes.audit);

  return { ok: true };
}

export async function downloadCsvAction(
  electionId: string,
  kind: "hasil" | "partisipasi",
): Promise<CsvDownloadResult> {
  try {
    await assertActiveAdmin();
    const csv =
      kind === "hasil"
        ? await exportResultsCsv(electionId)
        : await exportParticipantsCsv(electionId);

    revalidatePath(routes.audit);

    return {
      ok: true,
      csv,
      filename: `${electionId}-${kind === "hasil" ? "hasil-agregat" : "partisipasi-dpt"}.csv`,
    };
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal mengekspor file CSV."),
    };
  }
}
