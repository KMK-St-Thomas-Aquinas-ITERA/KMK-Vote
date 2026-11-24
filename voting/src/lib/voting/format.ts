const TZ = "Asia/Jakarta";

/** "2 Nov 2026, 09.14 WIB" */
export function formatDateTime(iso: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
  const time = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  return `${date}, ${time} WIB`;
}

/** "SENIN, 2 NOVEMBER 2026" */
export function formatToday() {
  return new Date()
    .toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ })
    .toUpperCase();
}

export function firstName(name: string) {
  return name.split(" ")[0];
}
