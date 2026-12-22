"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, RotateCcw, Search } from "lucide-react";
import type { Election } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { Badge, Button, ButtonLink, Select, Table } from "@/components/ui";

const PAGE_SIZE = 10;

export function PeriodeTable({ elections }: { elections: Election[] }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return elections.filter((election) => {
      const matchesStatus =
        statusFilter === "ALL" || election.status === statusFilter;
      const matchesQuery =
        !q ||
        election.name.toLowerCase().includes(q) ||
        election.academicYear.toLowerCase().includes(q) ||
        election.id.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [elections, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const hasActiveFilter = query.trim().length > 0 || statusFilter !== "ALL";

  function resetFilters() {
    setQuery("");
    setStatusFilter("ALL");
    setPage(1);
  }

  return (
    <div className="data-card">
      <search className="data-card-toolbar" aria-label="Filter daftar periode">
        <div className="field search">
          <label className="field-label" htmlFor="periode-search">
            Cari periode
          </label>
          <div className="search-wrap">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <input
              id="periode-search"
              type="search"
              className="input"
              placeholder="Nama atau tahun akademik..."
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
          label="Status"
          id="periode-status-filter"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="ALL">Semua status</option>
          <option value="DRAFT">DRAFT</option>
          <option value="OPEN">OPEN</option>
          <option value="CLOSED">CLOSED</option>
          <option value="LOCKED">LOCKED</option>
        </Select>

        {hasActiveFilter && (
          <Button variant="secondary" onClick={resetFilters}>
            <RotateCcw size={15} aria-hidden="true" />
            <span>Reset</span>
          </Button>
        )}
      </search>

      <Table label="Daftar periode pemilu">
        <thead>
          <tr>
            <th>Periode</th>
            <th className="cell-center" style={{ width: 140 }}>
              Status
            </th>
            <th className="cell-center" style={{ width: 130 }}>
              Tahun
            </th>
            <th className="cell-center" style={{ width: 130 }}>
              Dibuat
            </th>
            <th className="cell-center" style={{ width: 120 }}>
              Aksi
            </th>
          </tr>
        </thead>
        <tbody>
          {pageItems.length === 0 ? (
            <tr>
              <td colSpan={5} className="cell-empty">
                {hasActiveFilter
                  ? "Tidak ada periode yang cocok dengan filter saat ini."
                  : "Belum ada periode pemilu terdaftar."}
              </td>
            </tr>
          ) : (
            pageItems.map((election) => {
              const activePositions = election.positions.filter(
                (item) => item.isActive,
              ).length;
              const activeCandidates = election.positions.reduce(
                (total, position) =>
                  total +
                  position.candidates.filter((item) => item.isActive).length,
                0,
              );
              const detailHref =
                election.status === "LOCKED"
                  ? routes.periode.arsip(election.id)
                  : routes.periode.detail(election.id);

              return (
                <tr key={election.id}>
                  <td>
                    <span className="cell-primary">{election.name}</span>
                    <span className="cell-sub">
                      {activePositions} jabatan aktif · {activeCandidates}{" "}
                      kandidat aktif
                    </span>
                  </td>
                  <td className="cell-center">
                    <Badge status={election.status}>{election.status}</Badge>
                  </td>
                  <td className="cell-center tabular-nums">
                    {election.academicYear}
                  </td>
                  <td className="cell-center tabular-nums">
                    {election.createdAt}
                  </td>
                  <td className="cell-center">
                    <ButtonLink
                      href={detailHref}
                      variant="ghost"
                      size="sm"
                      className="periode-action-btn"
                    >
                      <span>{election.status === "LOCKED" ? "Arsip" : "Buka"}</span>
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </ButtonLink>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </Table>

      <div className="data-card-footer">
        <span>
          Menampilkan {pageItems.length} dari {filtered.length} periode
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
