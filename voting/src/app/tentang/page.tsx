import type { Metadata } from "next";
import { AboutSoraView } from "@/components/about-sora-view";

export const metadata: Metadata = {
  title: "Apa itu Sora KMK? — Sistem Online Pemira KMK ITERA",
  description:
    "Mengenal SORA (Sistem Online Pemira), platform pemungutan suara digital resmi KMK St. Thomas Aquinas ITERA.",
};

export default function TentangPage() {
  return <AboutSoraView />;
}
