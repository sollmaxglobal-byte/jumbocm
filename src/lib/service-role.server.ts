// Resolves a working Supabase service role key at runtime.
//
// The new-format Secret key (sb_secret_…) is the only key that works on this
// project (the legacy service_role JWT is disabled), and it is easy to paste a
// stale or wrong value into SUPABASE_SERVICE_ROLE_KEY. When the configured key
// is rejected and a Supabase Management API access token is available, fetch
// the project's current default secret key once and use it for this process.
// When no access token is present, behaviour is unchanged.

let resolved: Promise<void> | undefined;

async function keyWorks(url: string, key: string): Promise<boolean> {
  try {
    const res = await fetch(`${url}/auth/v1/admin/users?per_page=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchProjectSecretKey(ref: string, token: string): Promise<string | undefined> {
  try {
    const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return undefined;
    const keys = (await res.json()) as Array<{ type?: string; api_key?: string }>;
    return keys.find((k) => k.type === "secret" && k.api_key)?.api_key;
  } catch {
    return undefined;
  }
}

export function ensureServiceRoleKey(): Promise<void> {
  if (!resolved) {
    resolved = (async () => {
      const url = (process.env["SUPABASE_URL"] || "").trim();
      const current = (process.env["SUPABASE_SERVICE_ROLE_KEY"] || "").trim();
      if (!url) return;
      if (current && (await keyWorks(url, current))) return;

      const token = (process.env["SUPABASE_ACCESS_TOKEN"] || "").trim();
      const ref = url.match(/^https?:\/\/([a-z0-9]+)\.supabase\.co/i)?.[1];
      if (!token || !ref) return;

      const secret = await fetchProjectSecretKey(ref, token);
      if (secret && (await keyWorks(url, secret))) {
        process.env["SUPABASE_SERVICE_ROLE_KEY"] = secret;
      }
    })().catch(() => {});
  }
  return resolved;
}
