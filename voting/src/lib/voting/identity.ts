// Aturan identitas PRD 5.1 & DB private.extract_itera_nim:
// email harus berakhiran tepat @student.itera.ac.id, ada local prefix sebelum titik,
// dan NIM = tepat sembilan digit setelah titik terakhir sebelum "@".
const STUDENT_DOMAIN = "@student.itera.ac.id";
const NIM_PATTERN = /^[^@\s]+\.([0-9]{9})@student\.itera\.ac\.id$/;

export const INVALID_EMAIL_MESSAGE =
  "Gunakan akun Google mahasiswa ITERA dengan format email institusi yang benar.";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function extractNim(email: string): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized.endsWith(STUDENT_DOMAIN)) return null;
  return normalized.match(NIM_PATTERN)?.[1] ?? null;
}

export function fallbackDisplayName(email: string): string {
  const normalized = normalizeEmail(email);
  const localPart = normalized.split("@")[0] ?? "";
  const withoutNim = localPart.replace(/\.[0-9]{9}$/, "");
  const cleaned = withoutNim.replace(/[._-]+/g, " ").trim();
  if (!cleaned) return normalized || "Pemilih";
  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
