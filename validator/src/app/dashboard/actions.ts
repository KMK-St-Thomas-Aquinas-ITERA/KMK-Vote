"use server";

import { revalidatePath } from "next/cache";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";

export type AddDptActionResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

function formText(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

export async function addDptVoterAction(
  electionId: string,
  formData: FormData
): Promise<AddDptActionResult> {
  let staff;
  try {
    staff = await getCurrentStaff();
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal memeriksa sesi dan izin petugas.",
    };
  }
  if (!staff?.role) {
    return { ok: false, message: "Sesi petugas tidak aktif atau akses sudah dicabut. Masuk kembali." };
  }
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      electionId
    )
  ) {
    return { ok: false, message: "Periode yang dipilih tidak valid." };
  }

  const nim = formText(formData, "nim");
  const fullName = formText(formData, "full_name");
  const faculty = formText(formData, "faculty");
  const studyProgram = formText(formData, "study_program");
  const gender = formText(formData, "gender");
  const cohortText = formText(formData, "cohort_year");
  const notes = formText(formData, "notes");

  if (!/^[0-9]{9}$/.test(nim)) {
    return { ok: false, message: "NIM harus tepat 9 digit angka." };
  }
  if (!fullName) {
    return { ok: false, message: "Nama lengkap wajib diisi." };
  }
  if (!notes) {
    return { ok: false, message: "Alasan pemeriksaan identitas wajib diisi." };
  }
  if (gender && gender !== "L" && gender !== "P") {
    return { ok: false, message: "Jenis kelamin harus L, P, atau tidak dipilih." };
  }

  let cohortYear: number | null = null;
  if (cohortText) {
    cohortYear = Number(cohortText);
    if (!Number.isInteger(cohortYear) || cohortYear < 2014 || cohortYear > 2100) {
      return { ok: false, message: "Angkatan harus berupa tahun antara 2014 dan 2100." };
    }
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_dpt_voter", {
    p_election_id: electionId,
    p_nim: nim,
    p_full_name: fullName,
    p_faculty: faculty || null,
    p_study_program: studyProgram || null,
    p_gender: gender || null,
    p_cohort_year: cohortYear,
    p_notes: notes,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "NIM tersebut sudah terdaftar pada DPT periode ini." };
    }
    if (error.code === "42501") {
      return { ok: false, message: "Akses ditolak. Pastikan akun petugas masih aktif." };
    }
    if (error.code === "P0001") {
      return { ok: false, message: "Periode tidak mengizinkan penambahan DPT. Hanya DRAFT atau OPEN yang dapat diubah." };
    }
    if (error.code === "22023") {
      return { ok: false, message: error.message };
    }
    return { ok: false, message: "Penambahan DPT gagal. Coba lagi atau hubungi Admin." };
  }

  revalidatePath("/dashboard");
  return { ok: true, message: "Pemilih berhasil ditambahkan ke DPT susulan." };
}
