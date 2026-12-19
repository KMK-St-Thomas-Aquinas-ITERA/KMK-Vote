import type { Election, Position } from "./types";

// Data contoh, disamakan dengan layar Admin / 06 Jabatan & Kandidat di Figma.
export const mockElection: Omit<Election, "status"> = {
  id: "pemilu-kmk-2026",
  name: "Pemilu KMK 2026",
  openedAt: "2026-11-02T08:00:00+07:00",
};

export const mockPositions: Position[] = [
  {
    id: "ketua-umum",
    name: "Ketua Umum",
    order: 1,
    candidates: [
      {
        id: "ketum-01",
        number: 1,
        name: "Adrian Pratama",
        tagline: "KMK yang hadir, bertumbuh, dan berdampak.",
        photoUrl: null,
        vision: "KMK ITERA yang hadir bagi setiap anggota, bertumbuh dalam iman, dan berdampak bagi kampus.",
        missions: [
          "Menghidupkan doa bersama dan pendalaman iman rutin.",
          "Membuka ruang mentoring antarangkatan.",
          "Berkolaborasi dengan paroki dan organisasi kampus.",
        ],
      },
      {
        id: "ketum-02",
        number: 2,
        name: "Clara Felicia",
        tagline: "Ruang kebersamaan yang terbuka dan peduli.",
        photoUrl: null,
        vision: "KMK ITERA sebagai rumah bersama yang terbuka, peduli, dan saling menguatkan.",
        missions: [
          "Program penyambutan dan pendampingan mahasiswa baru.",
          "Kegiatan sosial setiap semester.",
          "Keuangan organisasi yang transparan.",
        ],
      },
    ],
  },
  {
    id: "senator",
    name: "Senator",
    order: 2,
    candidates: [
      {
        id: "senator-01",
        number: 1,
        name: "Benediktus Rafael",
        tagline: "Aspirasi tersampaikan, langkah terarah.",
        photoUrl: null,
        vision: "Menjadi jembatan aspirasi anggota KMK yang jujur dan terarah.",
        missions: [
          "Forum aspirasi terbuka setiap bulan.",
          "Laporan tindak lanjut aspirasi yang jelas.",
        ],
      },
      {
        id: "senator-02",
        number: 2,
        name: "Theresia Putri",
        tagline: "Suara mahasiswa untuk pelayanan nyata.",
        photoUrl: null,
        vision: "Senator yang mendengar dan mengawal pelayanan nyata bagi anggota.",
        missions: [
          "Kotak aspirasi daring yang mudah diakses.",
          "Evaluasi program kerja bersama anggota.",
        ],
      },
    ],
  },
];
