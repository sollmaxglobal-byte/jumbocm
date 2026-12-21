import { cn } from "@/lib/utils";

/**
 * Unread counter for the support chat buttons. A compact pill in the chat's
 * WhatsApp green, ringed in the surrounding surface colour so it stays crisp
 * over icons, with a soft glow to catch the eye without animating forever.
 */
export function SupportUnreadBadge({
  count,
  className,
  label,
}: {
  count: number;
  className?: string;
  label?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      aria-label={label ?? `${count} unread support message${count === 1 ? "" : "s"}`}
      className={cn(
        "pointer-events-none grid h-[18px] min-w-[18px] place-items-center rounded-full",
        "bg-[#25D366] px-[5px] text-[10px] font-bold leading-none tracking-tight text-[#04120B]",
        "tabular-nums shadow-[0_2px_10px_rgba(37,211,102,0.5)] ring-2 ring-[#0A0B0D]",
        className,
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
