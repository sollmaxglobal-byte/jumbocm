import { createContext, useContext } from "react";
import type { SupportCallController } from "@/hooks/useSupportCall";

/** The one call session the signed-in app is running, if any. */
export const SupportCallContext = createContext<SupportCallController | null>(null);

/**
 * The call controls any support screen can use: the chat header starts a call,
 * the overlay answers one.
 */
export function useSupportCallCenter() {
  const value = useContext(SupportCallContext);
  if (!value) throw new Error("useSupportCallCenter must be used inside SupportCallProvider");
  return value;
}
