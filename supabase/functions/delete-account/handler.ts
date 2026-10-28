export type DeleteDependencies = {
  getUser: (token: string) => Promise<{ id: string; is_anonymous?: boolean } | null>;
  revoke: (token: string) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
  now?: () => number;
};
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
// Decode only AFTER getUser verifies this exact bearer token against Supabase Auth.
function recentAuthentication(token: string, now: number): boolean {
  try {
    const part = token.split(".")[1];
    if (!part) return false;
    const payload = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return (
      Array.isArray(payload.amr) &&
      payload.amr.some(
        (a: { method?: string; timestamp?: number }) =>
          a.method !== "token_refresh" &&
          typeof a.timestamp === "number" &&
          a.timestamp <= now + 30 &&
          a.timestamp >= now - 600,
      )
    );
  } catch {
    return false;
  }
}
export function createDeleteHandler(deps: DeleteDependencies) {
  return async (req: Request) => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return json({ error: "AFIN_METHOD_NOT_ALLOWED" }, 405);
    const token = req.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return json({ error: "AFIN_AUTH_REQUIRED" }, 401);
    try {
      const body = await req.json();
      if (
        !body ||
        Object.keys(body).some((k) => !["confirmation", "acknowledged"].includes(k)) ||
        body.confirmation !== "ELIMINAR MI CUENTA" ||
        body.acknowledged !== true
      )
        return json({ error: "AFIN_CONFIRMATION_REQUIRED" }, 400);
      const user = await deps.getUser(token);
      if (!user || user.is_anonymous) return json({ error: "AFIN_AUTH_REQUIRED" }, 401);
      if (!recentAuthentication(token, Math.floor((deps.now?.() ?? Date.now()) / 1000)))
        return json({ error: "AFIN_REAUTH_REQUIRED" }, 403);
      if (!(await deps.revoke(token))) return json({ error: "AFIN_SIGNOUT_FAILED" }, 503);
      if (!(await deps.remove(user.id))) return json({ error: "AFIN_DELETE_FAILED" }, 503);
      return json({ deleted: true });
    } catch {
      return json({ error: "AFIN_DELETE_FAILED" }, 400);
    }
  };
}
