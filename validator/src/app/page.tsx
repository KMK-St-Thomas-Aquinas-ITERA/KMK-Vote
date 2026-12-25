import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SignOutButton } from "./sign-out-button";
import { ValidatorLoginForm } from "./validator-login-form";
import { getCurrentStaff } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Masuk | Web Validator SORA KMK",
  description: "Masuk ke dashboard DPT SORA KMK.",
};

type HomeProps = {
  searchParams: Promise<{ error?: string }>;
};

export default function Home({ searchParams }: HomeProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#f2f2f2] px-4 text-sm text-[#666]">
          Memeriksa sesi petugas...
        </main>
      }
    >
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeContent({ searchParams }: HomeProps) {
  const [{ error }, staff] = await Promise.all([
    searchParams,
    getCurrentStaff(),
  ]);

  if (staff?.role) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f2f2f2] px-4 py-10 text-[#303030]">
      <section className="w-full max-w-md border border-[#d5d5d5] bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#777]">
          SORA KMK · ITERA
        </p>
        <h1 className="mt-3 text-2xl font-semibold">Masuk sebagai petugas</h1>
        <p className="mt-2 text-sm leading-6 text-[#666]">
          Gunakan akun Supabase Auth yang terdaftar aktif sebagai Validator atau
          Admin.
        </p>

        {staff ? (
          <div className="mt-6 border border-[#e5c9c9] bg-[#fff8f8] p-4">
            <h2 className="font-semibold">Akses belum diizinkan</h2>
            <p className="mt-1 break-all text-sm text-[#666]">{staff.email}</p>
            <p className="mt-2 text-sm leading-5 text-[#666]">
              Email ini belum memiliki akses aktif di daftar petugas. Hubungi
              Admin KMK untuk memeriksa `staff_access`.
            </p>
            <SignOutButton className="mt-4 min-h-10 border border-[#333] px-4 text-sm font-medium hover:bg-[#f4f4f4]" />
          </div>
        ) : (
          <ValidatorLoginForm error={error} />
        )}

        <p className="mt-6 border-t border-[#e5e5e5] pt-4 text-xs leading-5 text-[#777]">
          Data DPT hanya untuk kebutuhan operasional Validator. Isi surat suara
          dan perolehan kandidat tidak tersedia di aplikasi ini.
        </p>
      </section>
    </main>
  );
}
