import { localDemoValidators } from "./demo-validators";
import { ValidatorLoginForm } from "./validator-login-form";

const demoAccounts =
  process.env.NODE_ENV === "development" ? localDemoValidators : [];

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col border-4 border-[#292929] bg-[#f2f2f2] font-sans text-[#303030]">
      <header>
        <div className="border-b border-[#d1d1d1] bg-[#e8e8e8] px-[14px] py-[12px]">
          <h1 className="text-[15px] font-semibold leading-5">
            01 / Login panitia
          </h1>
          <p className="mt-1 text-[10px] leading-4 text-[#737373]">
            Masuk menggunakan ID pengguna dan password validator.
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
        <ValidatorLoginForm demoAccounts={demoAccounts} />
      </main>

      <footer className="px-5 pb-[10px] pt-1 text-[9px] leading-4 text-[#555]">
        Khusus validasi partisipan · Bukan halaman pemungutan suara
      </footer>
    </div>
  );
}
