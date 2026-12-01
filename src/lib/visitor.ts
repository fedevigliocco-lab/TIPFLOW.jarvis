import { isValidSession, passwordConfigured, SESSION_COOKIE } from "./auth";
import { isBot, visitorId } from "./qr";

// fede: chi è entrato in Jarvis da questo telefono o computer. Le sue prove non finiscono nei numeri del test.
export async function isOwner(headers: Headers): Promise<boolean> {
  if (!passwordConfigured()) return false;
  const cookie = headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  return isValidSession(cookie ? decodeURIComponent(cookie) : undefined);
}

// Chi sta visitando, a partire dalla richiesta. null per anteprime, robot e fede, che non si contano.
export async function visitorFrom(headers: Headers): Promise<string | null> {
  const userAgent = headers.get("user-agent") ?? "";
  if (isBot(userAgent)) return null;
  if (await isOwner(headers)) return null;
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "";
  return visitorId(ip, userAgent);
}
