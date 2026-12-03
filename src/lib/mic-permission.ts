// Microphone helpers shared by the voice recorder and the call screen.

/** A human explanation for a failed getUserMedia() call. */
export function describeMicError(error: unknown) {
  const name = (error as { name?: string } | null)?.name ?? "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Microphone access is blocked for this site. Tap the lock icon in the address bar, set Microphone to Allow, then try again.";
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
