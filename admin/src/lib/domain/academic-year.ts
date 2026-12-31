const MIN_ACADEMIC_YEAR_START = 2026;
const DEFAULT_ACADEMIC_YEAR_COUNT = 10;

export function getCurrentAcademicStartYear(now: Date = new Date()): number {
  const yearText = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).format(now);
  const parsed = Number.parseInt(yearText, 10);
  if (!Number.isInteger(parsed)) return MIN_ACADEMIC_YEAR_START;
  return Math.max(MIN_ACADEMIC_YEAR_START, parsed);
}

export function buildAcademicYearOptions(
  startYear: number,
  currentValue?: string,
  count: number = DEFAULT_ACADEMIC_YEAR_COUNT,
): string[] {
  const baseStart = Math.max(MIN_ACADEMIC_YEAR_START, startYear);
  const options = Array.from({ length: count }, (_, index) => {
    const year = baseStart + index;
    return `${year}/${year + 1}`;
  });
  const normalizedCurrent = currentValue?.trim();
  if (normalizedCurrent && !options.includes(normalizedCurrent)) {
    return [normalizedCurrent, ...options];
  }
  return options;
}
