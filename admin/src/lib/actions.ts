"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { routes } from "@/lib/routes";
import { hasMockSession } from "@/lib/mock-session";
import {
  addCandidate,
  addPosition,
  addStaff,
  createElection,
  deleteCandidate,
  deletePosition,
  recordExportAudit,
  resetState,
  toggleStaff,
  transitionElection,
  updateCandidate,
  updateElection,
  updatePosition,
  type CandidateInput,
} from "@/lib/data/mock-repository";
import { canEditConfig } from "@/lib/domain/lifecycle";
import type { ActionState, TransitionResult } from "@/lib/domain/types";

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

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

async function requireSession(): Promise<void> {
  const authenticated = await hasMockSession();
  if (!authenticated) {
    throw new Error("Sesi Admin tidak ditemukan. Silakan masuk kembali.");
  }
}

function candidateInput(formData: FormData, includeActive: boolean): CandidateInput {
  return {
    name: required(formData, "name", "Nama kandidat"),
    number: optionalPositiveInt(formData, "number", "Nomor urut"),
    profile: text(formData, "profile"),
    vision: text(formData, "vision"),
    mission: text(formData, "mission"),
    workProgram: text(formData, "workProgram"),
    isActive: includeActive ? formData.get("isActive") === "on" : true,
  };
}

export async function createElectionAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let createdId: string | undefined;
  try {
    await requireSession();
    const election = createElection(
      required(formData, "name", "Nama periode"),
      required(formData, "academicYear", "Tahun akademik"),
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
    await requireSession();
    updateElection(
      id,
      required(formData, "name", "Nama periode"),
      required(formData, "academicYear", "Tahun akademik"),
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

export async function transitionElectionAction(
  id: string,
  status: "OPEN" | "CLOSED" | "LOCKED",
): Promise<TransitionResult> {
  try {
    await requireSession();
    transitionElection(id, status);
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

export async function resetDemoAction(): Promise<TransitionResult> {
  try {
    await requireSession();
    resetState();
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal mengatur ulang data demo."),
    };
  }
  revalidatePath("/", "layout");
  revalidatePath(routes.dashboard);
  revalidatePath(routes.periode.list);
  revalidatePath(routes.validator.list);
  revalidatePath(routes.audit);
  return { ok: true };
}

export async function createPositionAction(
  electionId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireSession();
    addPosition(
      electionId,
      required(formData, "name", "Nama jabatan"),
      optionalPositiveInt(formData, "displayOrder", "Urutan tampil"),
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
    await requireSession();
    updatePosition(
      electionId,
      positionId,
      required(formData, "name", "Nama jabatan"),
      optionalPositiveInt(formData, "displayOrder", "Urutan tampil"),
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
    await requireSession();
    deletePosition(electionId, positionId);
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
    await requireSession();
    addCandidate(electionId, positionId, candidateInput(formData, false));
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
    await requireSession();
    updateCandidate(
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
    await requireSession();
    deleteCandidate(electionId, positionId, candidateId);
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

export async function toggleStaffAction(id: string): Promise<TransitionResult> {
  try {
    await requireSession();
    toggleStaff(id);
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal memperbarui status Validator."),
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
    await requireSession();
    const email = required(formData, "email", "Email Validator").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { error: "Masukkan format email yang valid." };
    }
    addStaff(email);
  } catch (error) {
    return { error: errorMessage(error, "Gagal menambahkan Validator.") };
  }

  revalidatePath(routes.dashboard);
  revalidatePath(routes.validator.list);
  revalidatePath(routes.audit);
  redirect(routes.validator.list);
}

export async function logCsvExportAction(
  electionId: string,
  kind: "hasil" | "partisipasi",
): Promise<TransitionResult> {
  try {
    await requireSession();
    recordExportAudit(electionId, kind);
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal mencatat audit ekspor."),
    };
  }

  revalidatePath(routes.audit);
  return { ok: true };
}

export async function assertDraft(status: string): Promise<void> {
  if (!canEditConfig(status as Parameters<typeof canEditConfig>[0])) {
    throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  }
}
