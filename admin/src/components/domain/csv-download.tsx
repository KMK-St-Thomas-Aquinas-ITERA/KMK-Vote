"use client";

import { useState, useTransition } from "react";
import { Check, Download } from "lucide-react";
import { logCsvExportAction } from "@/lib/actions";
import { Button } from "@/components/ui";

function safeCell(value: string | number): string {
  const text = String(value).replace(/[\t\r\n]/g, " ");
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

export function CsvDownload({
  electionId,
  exportKind,
  filename,
  headers,
  rows,
  label,
}: {
  electionId: string;
  exportKind: "hasil" | "partisipasi";
  filename: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  label: string;
}) {
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function download() {
    const csvBody = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${safeCell(cell).replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");

    const blob = new Blob([`\uFEFF${csvBody}`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);

    startTransition(async () => {
      const result = await logCsvExportAction(electionId, exportKind);
      if (result.ok) {
        setStatusNote("Tercatat di audit log");
      } else {
        setStatusNote(result.error);
      }
    });
  }

  return (
    <>
      <Button
        variant="secondary"
        disabled={isPending || rows.length === 0}
        onClick={download}
      >
        <Download size={16} aria-hidden="true" />
        <span>{isPending ? "Mencatat..." : label}</span>
      </Button>
      {statusNote && (
        <span
          className="badge badge-info"
          role="status"
          aria-live="polite"
        >
          <Check size={12} aria-hidden="true" />
          <span>{statusNote}</span>
        </span>
      )}
    </>
  );
}
