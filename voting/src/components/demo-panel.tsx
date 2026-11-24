"use client";

// Panel khusus development untuk berpindah skenario selama backend belum ada.

import { useState } from "react";
import {
  DEMO_INVALID_EMAIL,
  DEMO_VALID_EMAIL,
  readDemoState,
  resetDemoState,
  writeDemoState,
  type DemoState,
} from "@/lib/voting/api";
import type { ElectionStatus } from "@/lib/voting/types";

export function DemoPanel() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<DemoState | null>(null);

  if (process.env.NODE_ENV === "production") return null;

  function apply(patch: Partial<DemoState>) {
    writeDemoState(patch);
    window.location.reload();
  }

  function toggle() {
    if (!open) setState(readDemoState());
    setOpen(!open);
  }

  return (
    <div className="fixed bottom-24 right-3 z-40 text-xs">
      {open && state && (
        <div className="mb-2 w-64 space-y-3 rounded-control border border-line bg-surface p-4 shadow-lg">
          <p className="font-semibold text-ink">Skenario demo</p>
          <label className="block">
            <span className="text-ink-2">Status periode</span>
            <select
              value={state.electionStatus}
              onChange={(e) => apply({ electionStatus: e.target.value as ElectionStatus })}
              className="mt-1 w-full rounded-md border border-line bg-canvas px-2 py-1.5"
            >
              {["DRAFT", "OPEN", "CLOSED", "LOCKED"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-ink-2">Status pemilih</span>
            <select
              value={state.votedAt ? "VOTED" : state.validated ? "VALIDATED" : "PENDING"}
              onChange={(e) => {
                const v = e.target.value;
                apply({
                  validated: v !== "PENDING",
                  votedAt: v === "VOTED" ? new Date().toISOString() : null,
                });
              }}
              className="mt-1 w-full rounded-md border border-line bg-canvas px-2 py-1.5"
            >
              <option>PENDING</option>
              <option>VALIDATED</option>
              <option>VOTED</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={state.loginEmail === DEMO_INVALID_EMAIL}
              onChange={(e) => apply({ loginEmail: e.target.checked ? DEMO_INVALID_EMAIL : DEMO_VALID_EMAIL, signedIn: false })}
            />
            Login pakai email non-ITERA
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={state.failNextSubmit} onChange={(e) => apply({ failNextSubmit: e.target.checked })} />
            Simulasi koneksi putus saat kirim
          </label>
          <button
            onClick={() => {
              resetDemoState();
              window.location.reload();
            }}
            className="w-full rounded-md border border-line px-2 py-1.5 text-ink-2 hover:bg-sunken"
          >
            Reset demo
          </button>
        </div>
      )}
      <button onClick={toggle} className="ml-auto block rounded-full bg-ink px-3 py-1.5 font-semibold text-surface shadow">
        {open ? "Tutup demo" : "Demo"}
      </button>
    </div>
  );
}
