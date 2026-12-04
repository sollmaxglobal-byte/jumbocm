import { format } from "date-fns";

/** "Online" while the other side is here, then when they were last seen. */
export function presenceLabel(online: boolean, lastSeenAt: string | null) {
  if (online) return "Online";
  if (!lastSeenAt) return "Offline";
  const seen = new Date(lastSeenAt);
  const minutes = Math.floor((Date.now() - seen.getTime()) / 60_000);
  if (!isFinite(minutes) || minutes < 0) return "Offline";
  if (minutes < 1) return "Last seen just now";
  if (minutes < 60) return `Last seen ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Last seen ${hours} h ago`;
  if (hours < 48) return "Last seen yesterday";
  const days = Math.floor(hours / 24);
  if (days < 7) return `Last seen ${days} days ago`;
  return `Last seen ${format(seen, "d MMM yyyy")}`;
}
