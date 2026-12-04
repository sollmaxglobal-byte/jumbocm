const EVENT = "jumbo:support-alert";

/**
 * Broadcasts that a WhatsApp-style chat alert is on screen, so the push setup
 * prompt can move out of its way instead of overlapping it.
 */
export function announceSupportAlert(open: boolean) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: open }));
}

export function onSupportAlertChange(callback: (open: boolean) => void) {
  if (typeof window === "undefined") return () => {};
  const handler = (event: Event) => callback(Boolean((event as CustomEvent).detail));
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
