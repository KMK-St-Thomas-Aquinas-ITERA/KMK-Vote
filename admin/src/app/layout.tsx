import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SORA KMK — Admin",
  description: "Panel administrasi pemilu KMK ITERA",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
