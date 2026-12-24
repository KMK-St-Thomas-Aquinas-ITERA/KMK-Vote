"use client";

import { useMemo, useState, useTransition } from "react";
import { CircleAlert, RotateCcw, Search } from "lucide-react";
import { toggleStaffAction } from "@/lib/actions";
import type { StaffMember, StaffRole } from "@/lib/domain/types";
import { Badge, Banner, Button, Select, Table } from "@/components/ui";

const PAGE_SIZE = 10;

export function ValidatorTable({ staff }: { staff: StaffMember[] }) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeAdminCount = useMemo(
    () => staff.filter((m) => m.role === "ADMIN" && m.isActive).length,
    [staff],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return staff.filter((member) => {
      const matchesRole = roleFilter === "ALL" || member.role === roleFilter;
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && member.isActive) ||
        (statusFilter === "INACTIVE" && !member.isActive);
      const matchesQuery = !q || member.email.toLowerCase().includes(q);
      return matchesRole && matchesStatus && matchesQuery;
    });
  }, [staff, query, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const hasActiveFilter =
    query.trim().length > 0 || roleFilter !== "ALL" || statusFilter !== "ALL";

  function handleToggle(
    id: string,
    email: string,
    role: StaffRole,
    nextIsActive: boolean,
  ) {
    setError(null);
    setPendingId(id);
    startTransition(async () => {
      const result = await toggleStaffAction(email, role, nextIsActive);
      if (!result.ok) {
        setError(result.error);
      }
      setPendingId(null);
    });
  }

  function resetFilters() {
    setQuery("");
    setRoleFilter("ALL");
    setStatusFilter("ALL");
    setPage(1);
  }

  return (
    <>
      {error && (
        <Banner tone="error" icon={<CircleAlert size={16} />}>
          {error}
        </Banner>
      )}

      <div className="data-card">
        <search
          className="data-card-toolbar"
          aria-label="Filter daftar staf dan Validator"
        >
          <div className="field search">
            <label className="field-label" htmlFor="validator-search">
              Cari staf
            </label>
            <div className="search-wrap">
              <Search size={16} className="search-icon" aria-hidden="true" />
              <input
                id="validator-search"
                type="search"
                className="input"
                placeholder="Cari berdasarkan email..."
                autoCorrect="off"
                autoCapitalize="none"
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
            label="Role"
            id="validator-role-filter"
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Semua role</option>
            <option value="VALIDATOR">VALIDATOR</option>
            <option value="ADMIN">ADMIN</option>
          </Select>

          <Select
            label="Status akses"
            id="validator-status-filter"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Semua status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Nonaktif</option>
          </Select>

          {hasActiveFilter && (
            <Button variant="secondary" onClick={resetFilters}>
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </search>

        <Table label="Daftar email staf dan Validator">
          <thead>
            <tr>
              <th>Email</th>
              <th className="cell-center" style={{ width: 160 }}>
                Role
              </th>
              <th className="cell-center" style={{ width: 160 }}>
                Status
              </th>
              <th className="cell-center" style={{ width: 160 }}>
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 ? (
              <tr>
                <td colSpan={4} className="cell-empty">
                  {hasActiveFilter
                    ? "Tidak ada staf yang cocok dengan filter."
                    : "Belum ada email staf yang terdaftar."}
                </td>
              </tr>
            ) : (
              pageItems.map((member) => {
                const busy = isPending && pendingId === member.id;
                const isLastActiveAdmin =
                  member.role === "ADMIN" &&
                  member.isActive &&
                  activeAdminCount <= 1;

                return (
                  <tr key={member.id}>
                    <td>
                      <span className="cell-primary">{member.email}</span>
                    </td>
                    <td className="cell-center">
                      <Badge
                        status={member.role === "ADMIN" ? "open" : "info"}
                      >
                        {member.role}
                      </Badge>
                    </td>
                    <td className="cell-center">
                      <Badge status={member.isActive ? "active" : "inactive"}>
                        {member.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </td>
                    <td className="cell-center">
                      <Button
                        variant={member.isActive ? "danger" : "secondary"}
                        size="sm"
                        className="validator-action-btn"
                        disabled={busy || isLastActiveAdmin}
                        title={
                          isLastActiveAdmin
                            ? "Admin aktif terakhir tidak dapat dinonaktifkan"
                            : undefined
                        }
                        onClick={() =>
                          handleToggle(
                            member.id,
                            member.email,
                            member.role,
                            !member.isActive,
                          )
                        }
                      >
                        {busy
                          ? "Menyimpan..."
                          : isLastActiveAdmin
                            ? "Dilindungi"
                            : member.isActive
                              ? "Nonaktifkan"
                              : "Aktifkan"}
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </Table>

        <div className="data-card-footer">
          <span>
            Menampilkan {pageItems.length} dari {filtered.length} staf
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
    </>
  );
}
