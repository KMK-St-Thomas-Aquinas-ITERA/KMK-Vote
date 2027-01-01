"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import type { AuditEntry } from "@/lib/domain/types";
import { Button, Select, Table } from "@/components/ui";

const PAGE_SIZE = 10;

type ActionGroup = "lifecycle" | "dpt" | "staff" | "export" | "other";

function deriveActionGroup(entry: AuditEntry): ActionGroup {
  const raw = entry.rawAction.toUpperCase();
  const normalized = entry.action.toLowerCase();
  if (
    raw.includes("TRANSITION_ELECTION") ||
    raw === "ELECTION_AUTO_OPENED" ||
    raw === "ELECTION_DELETED" ||
    normalized.includes("membuka") ||
    normalized.includes("menutup") ||
    normalized.includes("mengunci")
  ) {
    return "lifecycle";
  }
  if (raw.includes("DPT") || normalized.includes("dpt")) {
    return "dpt";
  }
  if (
    raw.includes("STAFF") ||
    raw.includes("BOOTSTRAP") ||
    normalized.includes("staf") ||
    normalized.includes("validator")
  ) {
    return "staff";
  }
  if (raw.includes("EXPORT") || normalized.includes("ekspor")) {
    return "export";
  }
  return "other";
}

function resolvePeriodDisplay(
  entry: AuditEntry,
  electionNames: Record<string, string>,
): { label: string; muted: boolean } {
  if (entry.electionId) {
    return {
      label:
        electionNames[entry.electionId] ??
        entry.periodFallback ??
        entry.electionId,
      muted: false,
    };
  }
  if (entry.isGlobal) {
    return { label: "Global", muted: true };
  }
  const label = entry.periodFallback ?? "Periode terhapus";
  return { label, muted: label === "Periode terhapus" };
}

export function AuditTable({
  audits,
  electionNames,
}: {
  audits: AuditEntry[];
  electionNames: Record<string, string>;
}) {
  const [query, setQuery] = useState("");
  const [actorFilter, setActorFilter] = useState("ALL");
  const [actionGroupFilter, setActionGroupFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const actors = useMemo(() => {
    return Array.from(new Set(audits.map((item) => item.actor))).sort();
  }, [audits]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return audits.filter((entry) => {
      const periodLabel = resolvePeriodDisplay(entry, electionNames).label;
      const matchesActor = actorFilter === "ALL" || entry.actor === actorFilter;
      const matchesGroup =
        actionGroupFilter === "ALL" ||
        deriveActionGroup(entry) === actionGroupFilter;
      const matchesQuery =
        !q ||
        entry.action.toLowerCase().includes(q) ||
        entry.rawAction.toLowerCase().includes(q) ||
        entry.target.toLowerCase().includes(q) ||
        entry.actor.toLowerCase().includes(q) ||
        periodLabel.toLowerCase().includes(q) ||
        (entry.reason ?? "").toLowerCase().includes(q);
      return matchesActor && matchesGroup && matchesQuery;
    });
  }, [audits, electionNames, query, actorFilter, actionGroupFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const hasActiveFilter =
    query.trim().length > 0 ||
    actorFilter !== "ALL" ||
    actionGroupFilter !== "ALL";

  function resetFilters() {
    setQuery("");
    setActorFilter("ALL");
    setActionGroupFilter("ALL");
    setPage(1);
  }

  return (
    <div className="data-card">
      <search className="data-card-toolbar" aria-label="Filter audit log">
        <div className="field search">
          <label className="field-label" htmlFor="audit-search">
            Cari audit
          </label>
          <div className="search-wrap">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <input
              id="audit-search"
              type="search"
              className="input"
              placeholder="Aksi, NIM, target, atau periode..."
              autoCorrect="off"
              spellCheck={false}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <Select
          label="Aktor"
          id="audit-actor-filter"
          value={actorFilter}
          onChange={(event) => {
            setActorFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="ALL">Semua aktor</option>
          {actors.map((actor) => (
            <option key={actor} value={actor}>
              {actor}
            </option>
          ))}
        </Select>

        <Select
          label="Jenis aksi"
          id="audit-action-group-filter"
          value={actionGroupFilter}
          onChange={(event) => {
            setActionGroupFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="ALL">Semua aksi</option>
          <option value="dpt">DPT</option>
          <option value="lifecycle">Lifecycle</option>
          <option value="staff">Staf / Validator</option>
          <option value="export">Ekspor CSV</option>
        </Select>

        {hasActiveFilter && (
          <Button variant="secondary" onClick={resetFilters}>
            <RotateCcw size={15} aria-hidden="true" />
            <span>Reset</span>
          </Button>
        )}
      </search>

      <Table label="Riwayat audit administratif">
        <thead>
          <tr>
            <th>Waktu</th>
            <th>Aksi</th>
            <th>Aktor</th>
            <th>Target</th>
            <th>Periode</th>
          </tr>
        </thead>
        <tbody>
          {pageItems.length === 0 ? (
            <tr>
              <td colSpan={5} className="cell-empty">
                {hasActiveFilter
                  ? "Tidak ada entri audit yang cocok dengan filter."
                  : "Belum ada aktivitas audit yang tercatat."}
              </td>
            </tr>
          ) : (
            pageItems.map((audit) => {
              const period = resolvePeriodDisplay(audit, electionNames);
              return (
                <tr key={audit.id}>
                  <td className="tabular-nums" style={{ whiteSpace: "nowrap" }}>
                    {audit.createdAt}
                  </td>
                  <td>{audit.action}</td>
                  <td>{audit.actor}</td>
                  <td>{audit.target}</td>
                  <td>
                    {period.muted ? (
                      <span className="muted">{period.label}</span>
                    ) : (
                      period.label
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </Table>

      <div className="data-card-footer">
        <span>
          Menampilkan {pageItems.length} dari {filtered.length} entri audit
        </span>
        <div className="pagination-controls">
          <Button
            variant="secondary"
            size="sm"
            disabled={safePage <= 1}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
          >
            Sebelumnya
          </Button>
          <span className="tabular-nums">
            Hal {safePage} / {totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={safePage >= totalPages}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
          >
            Berikutnya
          </Button>
        </div>
      </div>
    </div>
  );
}
