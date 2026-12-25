"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function signOut() {
    setIsSigningOut(true);
    setErrorMessage(null);

    try {
      const { error } = await createClient().auth.signOut();
      if (error) {
        setErrorMessage("Gagal keluar. Periksa koneksi dan coba lagi.");
        setIsSigningOut(false);
        return;
      }
    } catch {
      setErrorMessage("Gagal keluar. Periksa koneksi dan coba lagi.");
      setIsSigningOut(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <div>
      <button
        type="button"
        onClick={signOut}
        disabled={isSigningOut}
        className={className}
      >
        {isSigningOut ? "Keluar..." : "Keluar"}
      </button>
      {errorMessage && (
        <p role="alert" className="mt-2 text-xs text-[#8a1f1f]">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
