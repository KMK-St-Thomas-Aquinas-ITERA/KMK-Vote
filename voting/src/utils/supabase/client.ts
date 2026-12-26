import { createBrowserClient } from "@supabase/ssr";
import { fetchWithTimeout } from "./fetch-with-timeout";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: { name: "sb-sora-voting-auth" },
      global: { fetch: fetchWithTimeout(15_000) },
    }
  );
}
