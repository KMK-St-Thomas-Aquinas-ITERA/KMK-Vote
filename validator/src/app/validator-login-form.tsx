"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

export function ValidatorLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    const normalizedEmail = email.trim().toLowerCase();

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (signInError) {
        setErrorMessage("Email atau password tidak sesuai, atau layanan login tidak tersedia.");
        return;
      }

      const { data: access, error: accessError } = await supabase
        .from("staff_access")
        .select("role, is_active")
        .eq("email_normalized", normalizedEmail)
        .maybeSingle();

      if (accessError) {
        await supabase.auth.signOut();
        setErrorMessage("Izin petugas gagal diperiksa. Coba lagi atau hubungi Admin.");
        return;
      }

      if (
        !access?.is_active ||
        (access.role !== "VALIDATOR" && access.role !== "ADMIN")
      ) {
        await supabase.auth.signOut();
        setErrorMessage("Akun ini tidak memiliki akses Validator/Admin yang aktif.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat menghubungi layanan login. Periksa koneksi lalu coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <div>
        <label htmlFor="validator-email" className="mb-1.5 block text-sm font-medium">
          Email petugas
        </label>
        <input
          id="validator-email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="min-h-11 w-full border border-[#cfcfcf] px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#202020]"
          placeholder="nama@contoh.ac.id"
        />
      </div>

      <div>
        <label htmlFor="validator-password" className="mb-1.5 block text-sm font-medium">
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
          className="min-h-11 w-full border border-[#cfcfcf] px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#202020]"
          placeholder="Password akun Supabase"
        />
      </div>

      {errorMessage && (
        <p role="alert" className="border border-[#e5c9c9] bg-[#fff8f8] px-3 py-2 text-sm text-[#8a1f1f]">
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="min-h-11 w-full bg-[#202020] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#383838] disabled:cursor-wait disabled:opacity-60"
      >
        {isSubmitting ? "Memeriksa akses..." : "Masuk"}
      </button>
    </form>
  );
}
