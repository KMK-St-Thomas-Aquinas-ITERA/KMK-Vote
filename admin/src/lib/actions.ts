"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { routes } from "@/lib/routes";
import {
  addCandidate,
  addPosition,
  addStaff,
  createElection,
  deletePosition,
  resetState,
  toggleStaff,
  transitionElection,
  updatePosition,
  updateCandidate,
  updateElection,
} from "@/lib/data/mock-repository";
import { canEditConfig } from "@/lib/domain/lifecycle";

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function required(formData: FormData, key: string): string {
  const value = text(formData, key);
  if (!value) throw new Error(`Kolom ${key} wajib diisi.`);
  return value;
}

export async function createElectionAction(formData: FormData) {
  const election = createElection(required(formData, "name"), required(formData, "academicYear"));
  revalidatePath(routes.periode.list);
  redirect(routes.periode.detail(election.id));
}

export async function updateElectionAction(id: string, formData: FormData) {
  updateElection(id, required(formData, "name"), required(formData, "academicYear"));
  revalidatePath(routes.periode.detail(id), "layout");
  redirect(routes.periode.detail(id));
}

export async function transitionElectionAction(id: string, status: "OPEN" | "CLOSED" | "LOCKED") {
  transitionElection(id, status);
  revalidatePath(routes.periode.detail(id), "layout");
}

export async function resetDemoAction() {
  resetState();
  revalidatePath(routes.dashboard);
}

export async function createPositionAction(electionId: string, formData: FormData) {
  addPosition(electionId, required(formData, "name"));
  revalidatePath(routes.periode.jabatan(electionId));
  redirect(routes.periode.jabatan(electionId));
}

export async function updatePositionAction(electionId: string, positionId: string, formData: FormData) {
  updatePosition(electionId, positionId, required(formData, "name"));
  revalidatePath(routes.periode.jabatan(electionId));
  redirect(routes.periode.jabatan(electionId));
}

export async function deletePositionAction(electionId: string, positionId: string) {
  deletePosition(electionId, positionId);
  revalidatePath(routes.periode.jabatan(electionId));
}

export async function createCandidateAction(electionId: string, positionId: string, formData: FormData) {
  addCandidate(electionId, positionId, candidateInput(formData));
  revalidatePath(routes.periode.jabatan(electionId));
  redirect(routes.periode.jabatan(electionId));
}

export async function updateCandidateAction(electionId: string, positionId: string, candidateId: string, formData: FormData) {
  updateCandidate(electionId, positionId, candidateId, candidateInput(formData));
  revalidatePath(routes.periode.jabatan(electionId));
  redirect(routes.periode.jabatan(electionId));
}

export async function toggleStaffAction(id: string) {
  toggleStaff(id);
  revalidatePath(routes.validator.list);
}

export async function createStaffAction(formData: FormData) {
  const email = required(formData, "email");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Masukkan email yang valid.");
  addStaff(email);
  revalidatePath(routes.validator.list);
  redirect(routes.validator.list);
}

function candidateInput(formData: FormData) {
  return {
    name: required(formData, "name"),
    number: text(formData, "number") ? Number(text(formData, "number")) : undefined,
    profile: text(formData, "profile"),
    vision: text(formData, "vision"),
    mission: text(formData, "mission"),
    workProgram: text(formData, "workProgram"),
  };
}

export async function assertDraft(status: string) {
  if (!canEditConfig(status as Parameters<typeof canEditConfig>[0])) {
    throw new Error("Konfigurasi dibekukan setelah periode dibuka.");
  }
}
