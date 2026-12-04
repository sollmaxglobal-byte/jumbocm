import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BellRing, Smartphone, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getPushAudienceStats, listPushInstalls, sendPushNotification } from "@/lib/push.functions";
import { PushToggle } from "@/components/PushToggle";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/admin/push")({
  component: AdminPush,
});

type AudienceStat = {
  value: string;
  label: string;
  description: string;
  devices: number;
  users: number;
};

type Broadcast = {
  id: string;
  title: string;
  body: string;
  url: string | null;
  sent_count: number;
  created_at: string;
};

type PushInstall = {
  userId: string;
  name: string;
  phone: string | null;
  devices: number;
  platform: string;
  installedAt: string;
  lastActiveAt: string;
};

function AdminPush() {
  const [audiences, setAudiences] = useState<AudienceStat[]>([]);
  const [configured, setConfigured] = useState(true);
  const [configReason, setConfigReason] = useState<string | null>(null);
  const [audience, setAudience] = useState("all");
  const [history, setHistory] = useState<Broadcast[]>([]);
  const [installs, setInstalls] = useState<PushInstall[]>([]);
  const [deviceCount, setDeviceCount] = useState(0);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const [{ data }, stats, installsRes] = await Promise.all([
        supabase
          .from("push_broadcasts")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(20),
        getPushAudienceStats(),
        listPushInstalls(),
      ]);
      setHistory((data ?? []) as Broadcast[]);
      setAudiences(stats.audiences);
      setConfigured(stats.configured);
      setConfigReason(stats.reason ?? null);
      setInstalls(installsRes.users as PushInstall[]);
      setDeviceCount(installsRes.devices);
      setError(null);
    } catch (err) {
      // A missing push_subscriptions table or a failed query must never look
      // like "0 devices": show the real reason instead.
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);

  const selected = audiences.find((item) => item.value === audience);
  const query = search.trim().toLowerCase();
  const shownInstalls = query
    ? installs.filter((user) => `${user.name} ${user.phone ?? ""}`.toLowerCase().includes(query))
    : installs;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const title = String(fd.get("title") ?? "").trim();
    const body = String(fd.get("body") ?? "").trim();
    const url = String(fd.get("url") ?? "").trim();
    if (!title || !body) return toast.error("Title and message are required");
    setBusy(true);
    try {
      const res = await sendPushNotification({
        data: { title, body, url: url || undefined, audience },
      });
      toast.success(
        `Sent to ${res.sent} of ${res.devices} device(s) · ${res.users} user(s)${
          res.failed ? ` · ${res.failed} failed` : ""
        }`,
      );
      form.reset();
      void load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl text-primary md:text-4xl">Push notifications</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Send an instant notification to a group of users who installed the app and turned alerts
          on.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <p className="font-semibold text-destructive">Could not read registered devices</p>
          <p className="mt-1 text-muted-foreground">{error}</p>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="font-display text-xl text-primary">This device</h2>
        <p className="text-sm text-muted-foreground">
          Downloading the app does not register it by itself. Turn alerts on here and this device
          appears in the list below and receives a WhatsApp-style alert for every new customer
          message, deposit and withdrawal.
        </p>
        <PushToggle audience="admin" onChange={() => void load()} />
      </div>

      {!configured && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <p className="font-semibold text-amber-700">Push notifications are not configured yet</p>
          <p className="mt-1 text-muted-foreground">
            {configReason ??
              "The server needs SUPABASE_SERVICE_ROLE_KEY (or VAPID_SEED) to sign deliveries."}{" "}
            No device can register for alerts until the server can sign them.
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {audiences.map((item) => {
          const active = item.value === audience;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => setAudience(item.value)}
              className={`rounded-2xl border p-4 text-left transition ${
                active
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card hover:border-primary/40"
              }`}
            >
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
                <Users className="h-3.5 w-3.5" /> {item.label}
              </div>
              <div className="mt-2 font-display text-2xl text-primary">{item.devices}</div>
              <div className="text-xs text-muted-foreground">
                devices · {item.users} user{item.users === 1 ? "" : "s"}
              </div>
            </button>
          );
        })}
      </div>

      <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-start gap-3 rounded-xl bg-muted/40 p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Smartphone className="h-4 w-4" />
          </span>
          <div className="text-sm">
            <div className="font-medium">Sending to: {selected?.label ?? "All app users"}</div>
            <div className="text-xs text-muted-foreground">
              {selected?.description} This will reach {selected?.devices ?? 0} device(s) across{" "}
              {selected?.users ?? 0} user(s) with alerts enabled.
            </div>
          </div>
        </div>

        <div>
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            name="title"
            maxLength={80}
            required
            placeholder="New investment plan available"
          />
        </div>
        <div>
          <Label htmlFor="body">Message</Label>
          <Textarea
            id="body"
            name="body"
            maxLength={300}
            required
            rows={3}
            placeholder="Join our group for daily updates…"
          />
        </div>
        <div>
          <Label htmlFor="url">Opens in the app (optional)</Label>
          <Input id="url" name="url" placeholder="/dashboard/invest" />
        </div>
        <div>
          <Button
            type="submit"
            disabled={busy || loading || !configured || !(selected?.devices ?? 0)}
            className="bg-primary text-primary-foreground hover:opacity-90"
          >
            <BellRing className="mr-2 h-4 w-4" /> {busy ? "Sending…" : "Send notification"}
          </Button>
          {configured && !loading && !(selected?.devices ?? 0) && (
            <p className="mt-2 text-xs text-muted-foreground">
              No devices in this group have notifications enabled yet.
            </p>
          )}
        </div>
      </form>

      <div>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl text-primary">Devices with notifications on</h2>
          <span className="text-xs text-muted-foreground">
            {installs.length} user{installs.length === 1 ? "" : "s"} · {deviceCount} device
            {deviceCount === 1 ? "" : "s"}
          </span>
        </div>
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name or phone"
          className="mb-3"
        />
        {loading ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Loading installs…
          </div>
        ) : shownInstalls.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            {installs.length === 0
              ? "No device has turned notifications on yet. Use “This device” above to turn them on."
              : "No user matches that search."}
          </div>
        ) : (
          <div className="space-y-2">
            {shownInstalls.map((user) => (
              <div
                key={user.userId}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{user.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {user.phone ?? "No phone"} · {user.platform}
                  </div>
                </div>
                <div className="shrink-0 text-right text-xs text-muted-foreground">
                  <div>
                    {user.devices} device{user.devices === 1 ? "" : "s"}
                  </div>
                  <div>since {formatDate(user.installedAt)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-3 font-display text-xl text-primary">Recent notifications</h2>
        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No notifications sent yet.
          </div>
        ) : (
          <div className="space-y-2">
            {history.map((b) => (
              <div key={b.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium">{b.title}</div>
                    <div className="text-sm text-muted-foreground">{b.body}</div>
                    {b.url && <div className="mt-1 break-all text-xs text-primary">{b.url}</div>}
                  </div>
                  <div className="shrink-0 text-right text-xs text-muted-foreground">
                    <div>{formatDate(b.created_at)}</div>
                    <div className="font-medium text-foreground">{b.sent_count} sent</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
