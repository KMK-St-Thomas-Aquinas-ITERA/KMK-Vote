import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col border-4 border-[#292929] bg-[#f2f2f2] font-sans text-[#303030]">
      <header>
        <div className="border-b border-[#d1d1d1] bg-[#e8e8e8] px-[14px] py-[12px]">
          <h1 className="text-[15px] font-semibold leading-5">
            01 / Login panitia
          </h1>
          <p className="mt-1 text-[10px] leading-4 text-[#737373]">
            Pratinjau alur validator. Login Google dan pembatasan akun akan
            dihubungkan pada tahap autentikasi.
          </p>
        </div>
        <nav
          aria-label="Identitas aplikasi"
          className="flex h-[54px] items-center border-b border-[#d4d4d4] bg-[#f7f7f7] px-5 text-[12px] font-semibold"
        >
          SORA KMK / TPS KMK ITERA
        </nav>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <section
          aria-labelledby="login-title"
          className="w-full max-w-[328px] border border-[#d5d5d5] bg-white px-[26px] py-[26px] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <div
            role="img"
            aria-label="Area logo KMK / SORA"
            className="flex h-[60px] w-[74px] flex-col items-center justify-center border border-[#d0d0d0] bg-[#ededed] text-center text-[8px] leading-[11px] text-[#777]"
          >
            <span>LOGO KMK / SORA</span>
            <span className="text-[7px]">Area logo</span>
          </div>

          <h2
            id="login-title"
            className="mt-[18px] text-[20px] font-semibold leading-6"
          >
            Web Validating
          </h2>
          <p className="mt-1 text-[12px] leading-4">Masuk sebagai Validator</p>
          <p className="mt-2 text-[11px] leading-[1.4] text-[#777]">
            Gunakan akun Google petugas terdaftar untuk memeriksa identitas
            partisipan di TPS KMK ITERA.
          </p>

          <Link
            href="/dashboard"
            aria-label="Lanjutkan ke dashboard pratinjau tanpa autentikasi"
            className="mt-4 flex h-[28px] w-full items-center justify-center rounded-[2px] bg-[#202020] px-3 text-[10px] font-medium text-white transition-colors hover:bg-[#383838] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
          >
            Masuk dengan Google
          </Link>

          <p className="mt-[14px] text-[9px] leading-[1.45] text-[#858585]">
            Pratinjau frontend tanpa autentikasi. Integrasi akun Google akan
            ditambahkan kemudian.
          </p>

          <div className="mt-[15px] border-t border-[#e5e5e5] pt-[11px]">
            <h3 className="text-[10px] font-semibold leading-4">
              Tidak dapat masuk?
            </h3>
            <p className="mt-1 text-[9px] leading-[1.45] text-[#555]">
              Pastikan akun sesuai penugasan. Hubungi panitia untuk memeriksa
              izin akses.
            </p>
          </div>
        </section>
      </main>

      <footer className="px-5 pb-[10px] pt-1 text-[9px] leading-4 text-[#555]">
        Khusus validasi partisipan · Bukan halaman pemungutan suara
      </footer>
    </div>
  );
}
