// Microphone helpers shared by the voice recorder and the call screen.

export type MicPermission = "granted" | "denied" | "prompt" | "unknown";

/** Current microphone permission, where the browser can report it. */
export async function micPermissionState(): Promise<MicPermission> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) return "unknown";
  try {
    const status = await navigator.permissions.query({
      name: "microphone" as PermissionName,
    });
    return status.state as MicPermission;
  } catch {
    return "unknown";
  }
}

/** A human explanation for a failed getUserMedia() call. */
export function describeMicError(error: unknown) {
  const name = (error as { name?: string } | null)?.name ?? "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Microphone access is blocked. Allow the microphone in your browser's site settings, then try again.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No microphone was found on this device.";
  }
  if (name === "NotReadableError") {
    return "Your microphone is busy in another app. Close it and try again.";
  }
  if (name === "NotSupportedError") {
    return "Voice needs a supported browser opened over HTTPS.";
  }
  return "Microphone access is needed for voice.";
}
