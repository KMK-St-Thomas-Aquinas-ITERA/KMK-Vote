"use client";

import { useState, useTransition } from "react";
import { Check, CircleAlert, Download } from "lucide-react";
import { downloadCsvAction } from "@/lib/actions";
import { Button } from "@/components/ui";

export function CsvDownload({
  electionId,
  exportKind,
  label,
  disabled = false,
}: {
  electionId: string;
  exportKind: "hasil" | "partisipasi";
  label: string;
  disabled?: boolean;
}) {
  const [statusNote, setStatusNote] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  function download() {
    setStatusNote(null);
    startTransition(async () => {
      const result = await downloadCsvAction(electionId, exportKind);
      if (!result.ok) {
        setStatusNote({ tone: "error", text: result.error });
        return;
      }

      const blob = new Blob([`\uFEFF${result.csv}`], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.filename;
      anchor.click();
      URL.revokeObjectURL(url);

      setStatusNote({ tone: "ok", text: "Tercatat di audit log" });
    });
  }

  return (
    <>
      <Button
        variant="secondary"
        disabled={isPending || disabled}
        onClick={download}
      >
        <Download size={16} aria-hidden="true" />
        <span>{isPending ? "Menyiapkan..." : label}</span>
      </Button>
      {statusNote && (
        <span
          className={`badge ${statusNote.tone === "error" ? "badge-danger" : "badge-info"}`}
          role={statusNote.tone === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          {statusNote.tone === "error" ? (
            <CircleAlert size={12} aria-hidden="true" />
          ) : (
            <Check size={12} aria-hidden="true" />
          )}
          <span>{statusNote.text}</span>
        </span>
      )}
    </>
  );
}
