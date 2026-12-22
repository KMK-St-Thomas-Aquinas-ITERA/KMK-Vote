import { cookies } from "next/headers";

export const SESSION_COOKIE = "sora_mock_session";

export async function hasMockSession(): Promise<boolean> {
  return Boolean((await cookies()).get(SESSION_COOKIE)?.value);
}
