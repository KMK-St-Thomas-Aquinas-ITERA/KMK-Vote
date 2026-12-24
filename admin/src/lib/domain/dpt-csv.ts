import type { DptGender, DptImportRowInput } from "./types";

export type DptCsvIssue = {
  rowNumber: number;
  nim: string;
  reason: string;
};

export type DptCsvParseResult = {
  rows: DptImportRowInput[];
  issues: DptCsvIssue[];
  duplicateCount: number;
  totalDataRows: number;
  strippedAgamaColumn: boolean;
  missingRequiredColumns: string[];
  delimiter: "," | ";";
};

type CanonicalField =
  | "nim"
  | "full_name"
  | "faculty"
  | "study_program"
  | "gender"
  | "cohort_year"
  | "agama_ignored";

const HEADER_ALIASES: Record<string, CanonicalField> = {
  nim: "nim",
  npm: "nim",
  full_name: "full_name",
  fullname: "full_name",
  nama: "full_name",
  nama_lengkap: "full_name",
  nama_mahasiswa: "full_name",
  name: "full_name",
  faculty: "faculty",
  fakultas: "faculty",
  study_program: "study_program",
  studyprogram: "study_program",
  prodi: "study_program",
  program_studi: "study_program",
  jurusan: "study_program",
  gender: "gender",
  jenis_kelamin: "gender",
  jeniskelamin: "gender",
  jk: "gender",
  kelamin: "gender",
  cohort_year: "cohort_year",
  cohortyear: "cohort_year",
  angkatan: "cohort_year",
  tahun_masuk: "cohort_year",
  tahun: "cohort_year",
  agama: "agama_ignored",
  religion: "agama_ignored",
};

export const DPT_CSV_TEMPLATE = [
  "nim,full_name,faculty,study_program,gender,cohort_year",
  "123140001,Contoh Mahasiswa Satu,FTI,Teknik Informatika,L,2023",
  "124140002,Contoh Mahasiswa Dua,FTIK,Arsitektur,P,2024",
].join("\r\n");

function normalizeHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^\w]/g, "");
}

function detectDelimiter(headerLine: string): "," | ";" {
  let commaCount = 0;
  let semiCount = 0;
  let inQuotes = false;

  for (let i = 0; i < headerLine.length; i += 1) {
    const ch = headerLine[i];
    if (ch === '"') {
      if (inQuotes && headerLine[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes) {
      if (ch === ",") commaCount += 1;
      if (ch === ";") semiCount += 1;
    }
  }

  return semiCount > commaCount ? ";" : ",";
}

function parseCsvRecords(input: string, delimiter: "," | ";"): string[][] {
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === delimiter) {
      row.push(field);
      field = "";
      continue;
    }
    if (ch === "\r") {
      if (input[i + 1] === "\n") i += 1;
      row.push(field);
      records.push(row);
      row = [];
      field = "";
      continue;
    }
    if (ch === "\n") {
      row.push(field);
      records.push(row);
      row = [];
      field = "";
      continue;
    }
    field += ch;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }

  return records;
}

function normalizeGender(raw: string): DptGender | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  if (clean === "l" || clean === "laki-laki" || clean === "laki laki" || clean === "pria" || clean === "m") {
    return "L";
  }
  if (clean === "p" || clean === "perempuan" || clean === "wanita" || clean === "f") {
    return "P";
  }
  return null;
}

function normalizeCohortYear(raw: string): number | null {
  const clean = raw.trim();
  if (!/^[0-9]{4}$/.test(clean)) return null;
  const year = Number(clean);
  if (!Number.isInteger(year) || year < 2014 || year > 2100) return null;
  return year;
}

export function parseDptCsv(rawContent: string): DptCsvParseResult {
  const content = rawContent.replace(/^\uFEFF/, "");
  const firstBreak = content.search(/\r?\n/);
  const firstLine = firstBreak === -1 ? content : content.slice(0, firstBreak);
  const delimiter = detectDelimiter(firstLine);
  const records = parseCsvRecords(content, delimiter).filter((cells) =>
    cells.some((cell) => cell.trim().length > 0),
  );

  if (records.length === 0) {
    return {
      rows: [],
      issues: [],
      duplicateCount: 0,
      totalDataRows: 0,
      strippedAgamaColumn: false,
      missingRequiredColumns: ["nim", "full_name"],
      delimiter,
    };
  }

  const headerCells = records[0];
  let strippedAgamaColumn = false;
  const columnMap = new Map<number, CanonicalField>();
  const presentFields = new Set<CanonicalField>();

  headerCells.forEach((rawHeader, index) => {
    const alias = HEADER_ALIASES[normalizeHeader(rawHeader)];
    if (!alias) return;
    if (alias === "agama_ignored") {
      strippedAgamaColumn = true;
      return;
    }
    if (!presentFields.has(alias)) {
      columnMap.set(index, alias);
      presentFields.add(alias);
    }
  });

  const missingRequiredColumns: string[] = [];
  if (!presentFields.has("nim")) missingRequiredColumns.push("nim");
  if (!presentFields.has("full_name")) missingRequiredColumns.push("full_name");

  if (missingRequiredColumns.length > 0) {
    return {
      rows: [],
      issues: [],
      duplicateCount: 0,
      totalDataRows: Math.max(0, records.length - 1),
      strippedAgamaColumn,
      missingRequiredColumns,
      delimiter,
    };
  }

  const seenNims = new Set<string>();
  const rows: DptImportRowInput[] = [];
  const issues: DptCsvIssue[] = [];
  let duplicateCount = 0;

  for (let idx = 1; idx < records.length; idx += 1) {
    const cells = records[idx];
    const rowNumber = idx + 1;

    let nim = "";
    let fullName = "";
    let faculty: string | null = null;
    let studyProgram: string | null = null;
    let gender: DptGender | null = null;
    let cohortYear: number | null = null;

    columnMap.forEach((field, colIndex) => {
      const value = (cells[colIndex] ?? "").trim();
      switch (field) {
        case "nim":
          nim = value;
          break;
        case "full_name":
          fullName = value;
          break;
        case "faculty":
          faculty = value || null;
          break;
        case "study_program":
          studyProgram = value || null;
          break;
        case "gender":
          gender = normalizeGender(value);
          break;
        case "cohort_year":
          cohortYear = normalizeCohortYear(value);
          break;
        case "agama_ignored":
          break;
      }
    });

    if (!/^[0-9]{9}$/.test(nim)) {
      issues.push({
        rowNumber,
        nim: nim || "—",
        reason: "NIM harus berupa tepat 9 digit angka.",
      });
      continue;
    }

    if (!fullName) {
      issues.push({
        rowNumber,
        nim,
        reason: "Nama lengkap wajib diisi.",
      });
      continue;
    }

    if (seenNims.has(nim)) {
      duplicateCount += 1;
      issues.push({
        rowNumber,
        nim,
        reason: "NIM duplikat di dalam file CSV.",
      });
      continue;
    }

    seenNims.add(nim);
    rows.push({
      nim,
      full_name: fullName,
      faculty,
      study_program: studyProgram,
      gender,
      cohort_year: cohortYear,
    });
  }

  return {
    rows,
    issues,
    duplicateCount,
    totalDataRows: Math.max(0, records.length - 1),
    strippedAgamaColumn,
    missingRequiredColumns: [],
    delimiter,
  };
}
