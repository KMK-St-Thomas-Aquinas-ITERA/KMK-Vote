"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui";

function safeCell(value: string | number): string {
  const text = String(value).replace(/[\t\r\n]/g, " ");
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

export function CsvDownload({ filename, headers, rows, label }: { filename: string; headers: string[]; rows: Array<Array<string | number>>; label: string }) {
  function download() {
    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${safeCell(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  return <Button variant="secondary" onClick={download}><Download size={18} /> {label}</Button>;
}
