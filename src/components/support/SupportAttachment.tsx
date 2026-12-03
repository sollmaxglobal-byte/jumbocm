import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/** Resolves a private attachment path to a short-lived signed URL. */
function useSignedUrl(path: string | null) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!path) return;
    let active = true;
    void (async () => {
      const { data } = await supabase.storage
        .from("support-attachments")
        .createSignedUrl(path, 60 * 60);
      if (active) setUrl(data?.signedUrl ?? null);
    })();
    return () => {
      active = false;
    };
  }, [path]);

  return url;
}

export function SupportAttachment({
  path,
  name,
  type,
  kind,
}: {
  path: string | null;
  name: string | null;
  type: string | null;
  kind: "file" | "voice";
}) {
  const url = useSignedUrl(path);

  if (kind === "voice") {
    return url ? (
      <audio controls preload="none" src={url} className="h-10 w-56 max-w-full" />
    ) : (
      <span className="text-xs opacity-70">Loading voice message…</span>
    );
  }

  const isImage = (type ?? "").startsWith("image/");

  if (isImage && url) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="block">
        <img
          src={url}
          alt={name ?? "Attachment"}
          className="max-h-56 w-full max-w-64 rounded-xl object-cover"
        />
      </a>
    );
  }

  return (
    <a
      href={url ?? undefined}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2 rounded-xl bg-white/[0.07] px-3 py-2 text-xs font-medium underline-offset-2 hover:underline"
    >
      <FileText className="h-4 w-4 shrink-0" />
      <span className="max-w-40 truncate">{name ?? "Attachment"}</span>
      <Download className="h-3.5 w-3.5 shrink-0 opacity-70" />
    </a>
  );
}
