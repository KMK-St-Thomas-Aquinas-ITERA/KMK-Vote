"use client";

export default function ApplicationError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f4f4f4] px-4 text-[#303030]">
      <section className="w-full max-w-lg border border-[#d5d5d5] bg-white p-6">
        <h1 className="text-xl font-semibold">Layanan Validator tidak tersedia</h1>
        <p className="mt-2 text-sm leading-6 text-[#666]">
          Data atau sesi gagal dimuat. Periksa koneksi dan konfigurasi Supabase,
          lalu coba kembali.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 min-h-10 border border-[#333] px-4 text-sm font-medium hover:bg-[#f4f4f4]"
        >
          Coba lagi
        </button>
      </section>
    </main>
  );
}
