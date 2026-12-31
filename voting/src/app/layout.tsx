import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono-code",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://kmk.ukm.itera.ac.id"),
  title: "Sora — Sistem Online Pemira KMK ITERA",
  description: "Sistem Online Pemira (SORA) resmi Keluarga Mahasiswa Katolik St. Thomas Aquinas ITERA.",
  openGraph: {
    title: "Sora KMK — Sistem Online Pemira",
    description:
      "Gunakan hak pilihmu pada Pemilihan Raya KMK St. Thomas Aquinas ITERA secara mudah, cepat, dan rahasia.",
    url: "https://kmk.ukm.itera.ac.id/sora/",
    siteName: "Sora KMK ITERA",
    locale: "id_ID",
    type: "website",
    images: [
      {
        url: "/sora/og-sora.png",
        width: 1200,
        height: 630,
        alt: "Sora KMK — Sistem Online Pemira KMK St. Thomas Aquinas ITERA",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sora KMK — Sistem Online Pemira",
    description:
      "Gunakan hak pilihmu pada Pemilihan Raya KMK St. Thomas Aquinas ITERA secara mudah, cepat, dan rahasia.",
    images: ["/sora/og-sora.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
