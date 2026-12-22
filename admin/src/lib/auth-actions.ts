"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { routes } from "@/lib/routes";
import { SESSION_COOKIE } from "@/lib/mock-session";

export async function signInDemo() {
  (await cookies()).set(SESSION_COOKIE, "admin-demo", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  redirect(routes.dashboard);
}

export async function signOutDemo() {
  (await cookies()).delete(SESSION_COOKIE);
  revalidatePath(routes.dashboard);
  redirect(routes.login);
}
