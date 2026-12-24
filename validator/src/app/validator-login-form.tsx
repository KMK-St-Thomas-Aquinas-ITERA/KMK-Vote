"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { DemoValidatorAccount } from "./demo-validators";

function AccessDeniedDialog({
  onClose,
}: {
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [contactMessage, setContactMessage] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="access-denied-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[720px] overflow-y-auto border border-[#c9c9c9] bg-white p-6 text-[#303030] shadow-xl backdrop:bg-black/40 sm:p-8"
    >
      <h2
        id="access-denied-title"
        className="text-[22px] font-semibold leading-8 sm:text-[27px]"
      >
        Akses ditolak
      </h2>
      <p className="mt-1 text-[16px] text-[#777]">Setelah login</p>

      <section className="mt-5 border border-[#d5d5d5] bg-[#f2f2f2] p-5">
        <h3 className="text-[19px] font-semibold">
          ID atau password tidak sesuai
        </h3>
        <p className="mt-3 text-[15px] leading-6">
          Periksa kembali ID validator dan password. Gunakan akun petugas
          terdaftar atau hubungi panitia.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="min-h-11 border border-[#333] bg-white px-5 text-[14px] font-medium hover:bg-[#e9e9e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
          >
            Ganti akun
          </button>
          <button
            type="button"
            onClick={() => setContactMessage(true)}
            className="min-h-11 border border-[#333] bg-white px-5 text-[14px] font-medium hover:bg-[#e9e9e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
          >
            Hubungi panitia
          </button>
        </div>
        {contactMessage && (
          <p role="status" className="mt-3 text-[12px] text-[#666]">
            Silakan hubungi panitia melalui kanal komunikasi resmi KMK ITERA.
          </p>
        )}
      </section>
    </dialog>
  );
}

export function ValidatorLoginForm({
  demoAccounts,
}: {
  demoAccounts: DemoValidatorAccount[];
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showAccessDenied, setShowAccessDenied] = useState(false);
  const [closedAccount, setClosedAccount] =
    useState<DemoValidatorAccount | null>(null);
  const [periodMessage, setPeriodMessage] = useState<string | null>(null);
  const [loginUnavailable, setLoginUnavailable] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginUnavailable(false);

    if (demoAccounts.length === 0) {
      setLoginUnavailable(true);
      return;
    }

    const account = demoAccounts.find(
      (candidate) =>
        candidate.username === username.trim() &&
        candidate.password === password
    );

    if (!account) {
      setShowAccessDenied(true);
      return;
    }

    if (account.periodStatus === "OPEN") {
      router.push("/dashboard");
      return;
    }

    setPeriodMessage(null);
    setClosedAccount(account);
  }

  function recheckPeriod() {
    if (!closedAccount) return;

    if (closedAccount.periodStatus === "OPEN") {
      router.push("/dashboard");
      return;
    }

    setPeriodMessage("Periode masih belum dibuka. Silakan periksa kembali nanti.");
  }

  if (closedAccount) {
    return (
      <section
        aria-labelledby="closed-period-title"
        className="w-full max-w-[720px] border border-[#c9c9c9] bg-white p-6 text-[#303030] sm:p-8"
      >
        <h2
          id="closed-period-title"
          className="text-[22px] font-semibold leading-8 sm:text-[27px]"
        >
          Tidak ada periode OPEN
        </h2>
        <p className="mt-1 text-[16px] text-[#777]">Area kerja / pengganti daftar</p>

        <div className="mt-5 border border-[#d5d5d5] bg-[#f2f2f2] p-5">
          <h3 className="text-[19px] font-semibold">Belum ada periode terbuka</h3>
          <p className="mt-3 text-[15px] leading-6">
            Validasi belum tersedia. Periksa kembali atau hubungi panitia
            terkait jadwal periode.
          </p>
          <button
            type="button"
            onClick={recheckPeriod}
            className="mt-5 min-h-11 border border-[#333] bg-white px-5 text-[14px] font-medium hover:bg-[#e9e9e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
          >
            Periksa lagi
          </button>
          {periodMessage && (
            <p role="status" className="mt-3 text-[12px] text-[#666]">
              {periodMessage}
            </p>
          )}
        </div>

        <p className="mt-5 text-[13px] text-[#777]">
          Tidak ada kontrol membuka / menutup periode.
        </p>
      </section>
    );
  }

  return (
    <>
      <section
        aria-labelledby="login-title"
        className="w-full max-w-[380px] border border-[#d5d5d5] bg-white px-6 py-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:px-[26px]"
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
          Masukkan ID pengguna dan password validator yang diberikan panitia.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="validator-username"
              className="mb-1 block text-[10px] font-medium"
            >
              ID pengguna
            </label>
            <input
              id="validator-username"
              name="username"
              autoComplete="username"
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="h-10 w-full border border-[#cfcfcf] px-3 text-[12px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#202020]"
              placeholder="Masukkan ID pengguna"
            />
          </div>

          <div>
            <label
              htmlFor="validator-password"
              className="mb-1 block text-[10px] font-medium"
            >
              Password
            </label>
            <input
              id="validator-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-10 w-full border border-[#cfcfcf] px-3 text-[12px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#202020]"
              placeholder="Masukkan password"
            />
          </div>

          <button
            type="submit"
            className="flex h-10 w-full items-center justify-center bg-[#202020] px-3 text-[11px] font-medium text-white transition-colors hover:bg-[#383838] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
          >
            Masuk
          </button>
        </form>

        <p className="mt-3 text-[9px] leading-[1.45] text-[#858585]">
          Pratinjau autentikasi lokal. Akun demo hanya tersedia saat development
          dan tidak terhubung ke database.
        </p>

        {demoAccounts.length > 0 && (
          <details className="mt-3 border-t border-[#e5e5e5] pt-2 text-[9px]">
            <summary className="cursor-pointer font-medium">
              Tampilkan akun demo lokal
            </summary>
            <ul className="mt-2 space-y-2 text-[#666]">
              {demoAccounts.map((account) => (
                <li key={account.username}>
                  <p>
                    <span className="font-medium">ID:</span> {account.username}
                    {" · "}
                    <span className="font-medium">Password:</span>{" "}
                    {account.password}
                  </p>
                  <p>
                    Periode {account.periodStatus === "OPEN" ? "OPEN" : "belum OPEN"}
                  </p>
                </li>
              ))}
            </ul>
          </details>
        )}

        {loginUnavailable && (
          <p role="alert" className="mt-3 text-[10px] text-[#8a1f1f]">
            Login demo hanya tersedia dalam mode development.
          </p>
        )}

        <div className="mt-[15px] border-t border-[#e5e5e5] pt-[11px]">
          <h3 className="text-[10px] font-semibold leading-4">
            Tidak dapat masuk?
          </h3>
          <p className="mt-1 text-[9px] leading-[1.45] text-[#555]">
            Pastikan ID dan password sesuai penugasan. Hubungi panitia untuk
            memeriksa izin akses.
          </p>
        </div>
      </section>

      {showAccessDenied && (
        <AccessDeniedDialog
          onClose={() => {
            setShowAccessDenied(false);
            setPassword("");
          }}
        />
      )}
    </>
  );
}
