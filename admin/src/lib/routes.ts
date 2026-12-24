export const routes = {
  home: "/",
  login: "/login",
  accessDenied: "/akses-ditolak",
  authCallback: "/auth/callback",
  dashboard: "/dashboard",
  periode: {
    list: "/periode",
    baru: "/periode/baru",
    detail: (periodeId: string) => `/periode/${periodeId}`,
    ubah: (periodeId: string) => `/periode/${periodeId}/ubah`,
    jabatan: (periodeId: string) => `/periode/${periodeId}/jabatan`,
    jabatanBaru: (periodeId: string) => `/periode/${periodeId}/jabatan/baru`,
    jabatanUbah: (periodeId: string, jabatanId: string) =>
      `/periode/${periodeId}/jabatan/${jabatanId}/ubah`,
    kandidatBaru: (periodeId: string, jabatanId: string) =>
      `/periode/${periodeId}/jabatan/${jabatanId}/kandidat/baru`,
    kandidatUbah: (periodeId: string, jabatanId: string, kandidatId: string) =>
      `/periode/${periodeId}/jabatan/${jabatanId}/kandidat/${kandidatId}/ubah`,
    dpt: (periodeId: string) => `/periode/${periodeId}/dpt`,
    statistik: (periodeId: string) => `/periode/${periodeId}/statistik`,
    rekap: (periodeId: string) => `/periode/${periodeId}/rekap`,
    ekspor: (periodeId: string) => `/periode/${periodeId}/ekspor`,
    arsip: (periodeId: string) => `/periode/${periodeId}/arsip`,
  },
  validator: {
    list: "/validator",
    baru: "/validator/baru",
  },
  audit: "/audit",
} as const;

export type InternalRoute = ReturnType<
  | typeof routes.periode.detail
  | typeof routes.periode.ubah
  | typeof routes.periode.jabatan
  | typeof routes.periode.jabatanBaru
  | typeof routes.periode.jabatanUbah
  | typeof routes.periode.kandidatBaru
  | typeof routes.periode.kandidatUbah
  | typeof routes.periode.dpt
  | typeof routes.periode.statistik
  | typeof routes.periode.rekap
  | typeof routes.periode.ekspor
  | typeof routes.periode.arsip
>;
