"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import type { AuditCategory, AuditEntry } from "@/lib/domain/types";
import { Badge, Button, Select, Table } from "@/components/ui";

const PAGE_SIZE = 10;

const categoryMeta: Record<AuditCategory, { label: string; status: string }> = {
  lifecycle: { label: "Lifecycle", status: "closed" },
  config: { label: "Konfigurasi", status: "info" },
  staff: { label: "Staf", status: "open" },
  export: { label: "Ekspor", status: "locked" },
};

export function AuditTable({
  audits,
  electionNames,
}: {
  audits: AuditEntry[];
  electionNames: Record<string, string>;
}) {
  const [query, setQuery] = useState("");
  const [actorFilter, setActorFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const actors = useMemo(() => {
    return Array.from(new Set(audits.map((item) => item.actor))).sort();
  }, [audits]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return audits.filter((entry) => {
      const electionLabel = entry.electionId
        ? (electionNames[entry.electionId] ?? entry.electionId)
        : "Global";
      const matchesActor = actorFilter === "ALL" || entry.actor === actorFilter;
      const matchesCategory =
        categoryFilter === "ALL" || entry.category === categoryFilter;
      const matchesQuery =
        !q ||
        entry.action.toLowerCase().includes(q) ||
        entry.target.toLowerCase().includes(q) ||
        entry.actor.toLowerCase().includes(q) ||
        electionLabel.toLowerCase().includes(q);
      return matchesActor && matchesCategory && matchesQuery;
    });
  }, [audits, electionNames, query, actorFilter, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const hasActiveFilter =
    query.trim().length > 0 ||
    actorFilter !== "ALL" ||
    categoryFilter !== "ALL";

  function resetFilters() {
    setQuery("");
    setActorFilter("ALL");
    setCategoryFilter("ALL");
    setPage(1);
  }

  return (
    <>
      <search className="filter-row" aria-label="Filter audit log">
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
              placeholder="Aksi, target, atau periode..."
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
          label="Kategori"
          id="audit-category-filter"
          value={categoryFilter}
          onChange={(event) => {
            setCategoryFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="ALL">Semua kategori</option>
          <option value="lifecycle">Lifecycle</option>
          <option value="config">Konfigurasi</option>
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
            <th>Kategori</th>
            <th>Aksi</th>
            <th>Aktor</th>
            <th>Target</th>
            <th>Periode</th>
          </tr>
        </thead>
        <tbody>
          {pageItems.length === 0 ? (
            <tr>
              <td colSpan={6} className="cell-empty">
                {hasActiveFilter
                  ? "Tidak ada entri audit yang cocok dengan filter."
                  : "Belum ada aktivitas audit yang tercatat."}
              </td>
            </tr>
          ) : (
            pageItems.map((audit) => {
              const meta = categoryMeta[audit.category];
              const periodLabel = audit.electionId
                ? (electionNames[audit.electionId] ?? audit.electionId)
                : "Global";
              return (
                <tr key={audit.id}>
                  <td className="tabular-nums" style={{ whiteSpace: "nowrap" }}>
                    {audit.createdAt}
                  </td>
                  <td>
                    <Badge status={meta.status}>{meta.label}</Badge>
                  </td>
                  <td className="cell-primary">{audit.action}</td>
                  <td>{audit.actor}</td>
                  <td>{audit.target}</td>
                  <td>
                    {audit.electionId ? (
                      periodLabel
                    ) : (
                      <span className="muted">Global</span>
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </Table>

      <div className="pagination">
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
    </>
  );
}
