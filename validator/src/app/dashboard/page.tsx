import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/auth";
import {
  getDptRecords,
  getElections,
  getParticipationStats,
  type ElectionRecord,
} from "@/lib/dpt";
import { SignOutButton } from "../sign-out-button";
import { DptDashboard } from "./participants-table";

export const metadata: Metadata = {
  title: "Monitoring DPT | Web Validator SORA KMK",
  description: "Monitoring DPT dan penambahan pemilih susulan SORA KMK.",
};

type DashboardPageProps = {
  searchParams: Promise<{ election?: string }>;
};

function defaultElection(elections: ElectionRecord[]): ElectionRecord | null {
  return (
    elections.find((election) => election.status === "OPEN") ??
    elections.find((election) => election.status === "DRAFT") ??
    elections[0] ??
    null
  );
}

export default function DashboardPage({ searchParams }: DashboardPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#f4f4f4] text-sm text-[#666]">
          Memuat dashboard DPT...
        </main>
      }
    >
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardContent({ searchParams }: DashboardPageProps) {
  const staff = await getCurrentStaff();
  if (!staff?.role) redirect("/");

  const [elections, params] = await Promise.all([getElections(), searchParams]);
  const selectedElection =
    elections.find((election) => election.id === params.election) ??
    defaultElection(elections);

  const [records, stats] = selectedElection
    ? await Promise.all([
        getDptRecords(selectedElection.id),
        getParticipationStats(selectedElection.id),
      ])
    : [[], null];

  return (
    <main className="min-h-dvh bg-[#f4f4f4] text-[#303030]">
      <header className="border-b border-[#d5d5d5] bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#777]">
              SORA KMK · TPS KMK ITERA
            </p>
            <h1 className="mt-1 text-xl font-semibold">Monitoring DPT</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-medium">{staff.email}</p>
              <p className="text-xs text-[#777]">{staff.role}</p>
            </div>
            <SignOutButton className="min-h-10 border border-[#aaa] px-3 text-sm font-medium hover:bg-[#f4f4f4]" />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        <section className="flex flex-wrap items-end justify-between gap-4 border border-[#d5d5d5] bg-white p-4">
          <div>
            <label htmlFor="election" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#777]">
              Periode
            </label>
            {elections.length > 0 ? (
              <form action="/dashboard" method="get" className="flex flex-wrap gap-2">
                <select
                  id="election"
                  name="election"
                  defaultValue={selectedElection?.id}
                  className="min-h-10 min-w-[260px] border border-[#cfcfcf] bg-white px-3 text-sm"
                >
                  {elections.map((election) => (
                    <option key={election.id} value={election.id}>
                      {election.name} · {election.period_key} · {election.status}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="min-h-10 border border-[#333] px-4 text-sm font-medium hover:bg-[#f4f4f4]"
                >
                  Tampilkan
                </button>
              </form>
            ) : (
              <p className="text-sm text-[#666]">Belum ada periode yang dapat diakses.</p>
            )}
          </div>
          {selectedElection && (
            <p className="border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-2 text-sm font-semibold">
              {selectedElection.status}
            </p>
          )}
        </section>

        {selectedElection && stats ? (
          <DptDashboard
            election={selectedElection}
            records={records}
            stats={stats}
          />
        ) : (
          <section className="border border-[#d5d5d5] bg-white p-6">
            <h2 className="font-semibold">Belum ada periode untuk dimonitor</h2>
            <p className="mt-2 text-sm leading-6 text-[#666]">
              Periode akan muncul setelah dibuat oleh Admin. Penambahan DPT
              susulan tersedia pada periode DRAFT atau OPEN.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
