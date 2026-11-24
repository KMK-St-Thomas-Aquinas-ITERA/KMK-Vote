// Aturan identitas PRD 5.1: email harus berakhiran tepat @student.itera.ac.id,
// NIM = sembilan digit setelah titik terakhir sebelum "@".
const STUDENT_DOMAIN = "@student.itera.ac.id";
const NIM_PATTERN = /\.([0-9]{9})@student\.itera\.ac\.id$/;

export const INVALID_EMAIL_MESSAGE =
  "Gunakan akun Google mahasiswa ITERA dengan format email institusi yang benar.";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function extractNim(email: string): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized.endsWith(STUDENT_DOMAIN)) return null;
  return normalized.match(NIM_PATTERN)?.[1] ?? null;
}
