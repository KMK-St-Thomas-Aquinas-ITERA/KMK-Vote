import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import type { AdminSession } from "@/lib/domain/types";
import { routes } from "@/lib/routes";

export type AdminSessionCheck =
  | { status: "ok"; admin: AdminSession }
  | { status: "unauthenticated" }
  | { status: "forbidden"; email: string };

function deriveInitials(name: string, email: string): string {
  const source = name.trim() || email.split("@")[0] || "AD";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function resolveDisplayName(
  metadata: Record<string, unknown> | undefined,
  email: string,
): string {
  const fullName =
    typeof metadata?.full_name === "string" ? metadata.full_name.trim() : "";
  const name = typeof metadata?.name === "string" ? metadata.name.trim() : "";
  if (fullName) return fullName;
  if (name) return name;
  const localPart = email.split("@")[0] ?? "Admin KMK";
  return localPart.replace(/[._-]+/g, " ");
}

export async function getAdminSession(): Promise<AdminSessionCheck> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.email) {
    return { status: "unauthenticated" };
  }

  const email = user.email.trim().toLowerCase();
  const { data: staff, error: staffError } = await supabase
    .from("staff_access")
    .select("role, is_active")
    .eq("email_normalized", email)
    .eq("role", "ADMIN")
    .eq("is_active", true)
    .maybeSingle();

  if (staffError || !staff) {
    return { status: "forbidden", email };
  }

  const displayName = resolveDisplayName(user.user_metadata, email);
  return {
    status: "ok",
    admin: {
      userId: user.id,
      email,
      displayName,
      initials: deriveInitials(displayName, email),
    },
  };
}

export async function requireActiveAdmin(): Promise<AdminSession> {
  const check = await getAdminSession();
  if (check.status === "unauthenticated") {
    redirect(routes.login);
  }
  if (check.status === "forbidden") {
    const params = new URLSearchParams({ email: check.email });
    redirect(`${routes.accessDenied}?${params.toString()}`);
  }
  return check.admin;
}

export async function assertActiveAdmin(): Promise<AdminSession> {
  const check = await getAdminSession();
  if (check.status === "unauthenticated") {
    throw new Error("Sesi Admin tidak ditemukan. Silakan masuk kembali.");
  }
  if (check.status === "forbidden") {
    throw new Error(
      "Akses ditolak: akun ini tidak terdaftar sebagai Admin/Main aktif.",
    );
  }
  return check.admin;
}
