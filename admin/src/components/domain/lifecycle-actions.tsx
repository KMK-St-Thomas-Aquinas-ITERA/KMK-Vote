"use client";

import { useState, useTransition } from "react";
import { LockKeyhole, Radio, X } from "lucide-react";
import { transitionElectionAction } from "@/lib/actions";
import type { ElectionStatus } from "@/lib/domain/types";
import { Button, Banner } from "@/components/ui";

export function LifecycleActions({ id, status }: { id: string; status: ElectionStatus }) {
  const [modal, setModal] = useState<"OPEN" | "CLOSED" | "LOCKED" | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [isPending, startTransition] = useTransition();
  if (status === "LOCKED") return null;
  const next = status === "DRAFT" ? "OPEN" : status === "OPEN" ? "CLOSED" : "LOCKED";
  const title = next === "OPEN" ? "Buka pemilu" : next === "CLOSED" ? "Tutup pemilu" : "Kunci pemilu";
  function submit() {
    startTransition(async () => {
      try { await transitionElectionAction(id, next); setModal(null); setConfirmed(false); } catch { setModal("OPEN"); }
    });
  }
  return <><Button onClick={() => setModal(next)}>{title}</Button>{modal && <div className="modal-backdrop"><div className="modal"><button className="modal-close" onClick={() => setModal(null)}><X size={20} /></button><div className="modal-icon">{modal === "LOCKED" ? <LockKeyhole /> : <Radio />}</div><h2>{title}?</h2><p className="muted">{modal === "OPEN" ? "Periksa kesiapan konfigurasi sebelum periode dapat menerima partisipan." : modal === "CLOSED" ? "Voting dan validasi baru akan ditutup setelah tindakan ini." : "Data periode akan menjadi read-only melalui operasi normal."}</p><Banner>{modal === "LOCKED" ? "Pastikan pemeriksaan akhir dan ekspor sudah selesai." : "Tindakan ini mengikuti lifecycle satu arah dan tidak dapat dibatalkan melalui UI."}</Banner>{modal === "LOCKED" && <label className="check-row"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Saya memahami data akan dikunci.</label>}<div className="modal-actions"><Button variant="secondary" onClick={() => setModal(null)}>Batal</Button><Button disabled={isPending || (modal === "LOCKED" && !confirmed)} onClick={submit}>{isPending ? "Memproses..." : title}</Button></div></div></div>}</>;
}
