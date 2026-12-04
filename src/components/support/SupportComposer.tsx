import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Mic, Paperclip, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { describeMicError } from "@/lib/mic-permission";
import type { ChatActivity } from "@/hooks/useSupportTyping";
import { MicPermissionDialog } from "./MicPermissionDialog";

export function SupportComposer({
  onSendText,
  onSendFile,
  onSendVoice,
  onShareLocation,
  onActivity,
}: {
  onSendText: (body: string) => Promise<unknown>;
  onSendFile: (file: File) => Promise<unknown>;
  onSendVoice: (blob: Blob, seconds: number) => Promise<unknown>;
  onShareLocation: (latitude: number, longitude: number) => Promise<unknown>;
  /** Tells the other side what this side is doing right now. */
  onActivity?: (state: ChatActivity) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [permissionOpen, setPermissionOpen] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const secondsRef = useRef(0);
  const cancelRef = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    secondsRef.current = seconds;
  }, [seconds]);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  const sendText = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await onSendText(body);
      setText("");
      onActivity?.("idle");
    } finally {
      setBusy(false);
    }
  };

  const pickFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      await onSendFile(file);
    } finally {
      setBusy(false);
    }
  };

  /** Sends the device's current position as a map link in the chat. */
  const shareLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Location is not available in this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          await onShareLocation(position.coords.latitude, position.coords.longitude);
        } catch {
          toast.error("Could not share your location.");
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        toast.error("Allow location access to share where you are.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  /** Starts the recorder. Throws so the caller can explain what went wrong. */
  const beginRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      throw new DOMException("Voice recording is not supported here", "NotSupportedError");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    let mr: MediaRecorder;
    try {
      mr = new MediaRecorder(stream);
    } catch (error) {
      stream.getTracks().forEach((track) => track.stop());
      throw error;
    }
    chunks.current = [];
    cancelRef.current = false;
    mr.ondataavailable = (event) => {
      if (event.data.size) chunks.current.push(event.data);
    };
    mr.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      const blob = new Blob(chunks.current, { type: mr.mimeType || "audio/webm" });
      const duration = secondsRef.current;
      setRecording(false);
      setSeconds(0);
      onActivity?.("idle");
      if (cancelRef.current || !blob.size) return;
      setBusy(true);
      try {
        await onSendVoice(blob, duration);
      } finally {
        setBusy(false);
      }
    };
    recorder.current = mr;
    mr.start();
    setRecording(true);
    setSeconds(0);
    onActivity?.("recording");
    timer.current = setInterval(() => setSeconds((value) => value + 1), 1000);
  };

  /**
   * Mic button: ask the browser for the microphone straight away so its own
   * permission prompt opens, the way a native app asks. Only a browser that
   * refuses without prompting (an already-blocked permission) gets an
   * explanation of how to allow it.
   */
  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setPermissionError("Voice messages need a supported browser opened over HTTPS.");
      setPermissionOpen(true);
      return;
    }
    setAsking(true);
    try {
      await beginRecording();
      setPermissionError(null);
    } catch (error) {
      setPermissionError(describeMicError(error));
      setPermissionOpen(true);
    } finally {
      setAsking(false);
    }
  };

  /** "Allow" in the prompt: the browser asks the user, then we start recording. */
  const allowRecording = async () => {
    setAsking(true);
    try {
      await beginRecording();
      setPermissionOpen(false);
      setPermissionError(null);
    } catch (error) {
      setPermissionError(describeMicError(error));
    } finally {
      setAsking(false);
    }
  };

  const stopRecording = (cancel = false) => {
    cancelRef.current = cancel;
    recorder.current?.stop();
    recorder.current = null;
  };

  if (recording) {
    return (
      <div className="flex items-center gap-3 border-t border-black/25 bg-[#1F2C34] px-3 py-3">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
        <span className="flex-1 text-sm font-medium tabular-nums text-[#E9EDEF]">
          Recording… {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Cancel recording"
          className="h-10 w-10 text-[#8696A0] hover:bg-white/10 hover:text-[#E9EDEF]"
          onClick={() => stopRecording(true)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          aria-label="Send voice message"
          className="h-10 w-10 bg-[#00A884] text-white hover:bg-[#029676]"
          onClick={() => stopRecording(false)}
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={sendText}
      className="flex items-end gap-1.5 border-t border-black/25 bg-[#1F2C34] px-2 py-2 md:gap-2"
    >
      <input ref={fileInput} type="file" hidden onChange={pickFile} />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Attach a file"
        disabled={busy}
        className="h-10 w-10 shrink-0 text-[#8696A0] hover:bg-white/10 hover:text-[#E9EDEF]"
        onClick={() => fileInput.current?.click()}
      >
        <Paperclip className="h-5 w-5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Share my location"
        disabled={busy || locating}
        className="h-10 w-10 shrink-0 text-[#8696A0] hover:bg-white/10 hover:text-[#E9EDEF]"
        onClick={shareLocation}
      >
        {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-5 w-5" />}
      </Button>
      <textarea
        value={text}
        onChange={(event) => {
          const value = event.target.value;
          setText(value);
          onActivity?.(value.trim() ? "typing" : "idle");
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void sendText(event);
          }
        }}
        rows={1}
        placeholder="Write a message…"
        className="max-h-28 min-h-10 flex-1 resize-none rounded-3xl border border-transparent bg-[#2A3942] px-4 py-2.5 text-base text-[#E9EDEF] outline-none placeholder:text-[#8696A0] focus-visible:ring-2 focus-visible:ring-[#00A884]/30 md:text-sm"
      />
      {text.trim() ? (
        <Button
          type="submit"
          size="icon"
          aria-label="Send message"
          disabled={busy}
          className="h-10 w-10 shrink-0 bg-[#00A884] text-white hover:bg-[#029676]"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      ) : (
        <Button
          type="button"
          size="icon"
          aria-label="Record a voice message"
          disabled={busy || asking}
          className="h-10 w-10 shrink-0 bg-[#00A884] text-white hover:bg-[#029676]"
          onClick={startRecording}
        >
          {busy || asking ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
        </Button>
      )}

      <MicPermissionDialog
        open={permissionOpen}
        error={permissionError}
        busy={asking}
        onOpenChange={(open) => {
          setPermissionOpen(open);
          if (!open) setPermissionError(null);
        }}
        onAllow={() => void allowRecording()}
      />
    </form>
  );
}
