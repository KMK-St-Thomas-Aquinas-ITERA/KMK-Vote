import { createClient } from "@/utils/supabase/server";

export type StaffRole = "ADMIN" | "VALIDATOR";

export type CurrentStaff = {
  userId: string;
  email: string;
  role: StaffRole | null;
};

export async function getCurrentStaff(): Promise<CurrentStaff | null> {
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError?.name === "AuthSessionMissingError") return null;
  if (userError) {
    throw new Error("Sesi petugas gagal diperiksa.");
  }
  if (!userData.user?.email) return null;

  const email = userData.user.email.trim().toLowerCase();
  const { data: access, error: accessError } = await supabase
    .from("staff_access")
    .select("role, is_active")
    .eq("email_normalized", email)
    .maybeSingle();

  if (accessError) {
    throw new Error("Izin petugas gagal dimuat.");
  }

  const role =
    access?.is_active &&
    (access.role === "ADMIN" || access.role === "VALIDATOR")
      ? access.role
      : null;

  return { userId: userData.user.id, email, role };
}
