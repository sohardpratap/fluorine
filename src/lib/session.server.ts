import { getCookie, setCookie } from "@tanstack/react-start/server";

// Anonymous workspace identity: an httpOnly cookie. Swap for a user id when auth arrives.
const COOKIE = "margin_sid";

export function getSessionId(): string {
  const existing = getCookie(COOKIE);
  if (existing && /^[a-f0-9-]{36}$/.test(existing)) return existing;
  const sid = crypto.randomUUID();
  setCookie(COOKIE, sid, {
    httpOnly: true,
    secure: true,
    // The editor preview runs in a cross-site iframe: Lax cookies aren't sent there, so every
    // request got a fresh session. None + Partitioned keeps one session inside the iframe too.
    sameSite: "none",
    partitioned: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return sid;
}
