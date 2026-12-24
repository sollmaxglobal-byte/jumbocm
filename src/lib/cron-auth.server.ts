// Shared authentication for the endpoints Supabase Cron calls every minute.
// The private secret lives in app_settings (never exposed to the browser), and
// the service-role key is also accepted so the job can be run by hand.
export async function isCronRequest(request: Request) {
  const { secretMatches } = await import("@/lib/deposit-verify.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const authorization = request.headers.get("authorization");
  const provided =
    request.headers.get("x-cron-secret")?.trim() ||
    (authorization ? authorization.replace(/^Bearer\s+/i, "").trim() : "") ||
    null;
  if (!provided) return false;

  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (serviceKey && secretMatches(provided, serviceKey)) return true;

  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("cron_secret")
    .eq("id", 1)
    .maybeSingle();
  const expected = (data as { cron_secret?: string | null } | null)?.cron_secret ?? null;
  return secretMatches(provided, expected);
}
