import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Paperclip, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function SupportComposer({
  onSendText,
  onSendFile,
  onSendVoice,
}: {
  onSendText: (body: string) => Promise<unknown>;
  onSendFile: (file: File) => Promise<unknown>;
  onSendVoice: (blob: Blob, seconds: number) => Promise<unknown>;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);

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

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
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
      timer.current = setInterval(() => setSeconds((value) => value + 1), 1000);
    } catch {
      toast.error("Microphone access is needed to record a voice message");
    }
  };

  const stopRecording = (cancel = false) => {
    cancelRef.current = cancel;
    recorder.current?.stop();
    recorder.current = null;
  };

  if (recording) {
    return (
      <div className="flex items-center gap-3 border-t border-border bg-card px-3 py-3">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-destructive" />
        <span className="flex-1 text-sm font-medium tabular-nums text-foreground">
          Recording… {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Cancel recording"
          onClick={() => stopRecording(true)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          aria-label="Send voice message"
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
      className="flex items-end gap-2 border-t border-border bg-[#F0F2F5] px-2 py-2"
    >
      <input ref={fileInput} type="file" hidden onChange={pickFile} />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Attach a file"
        disabled={busy}
        onClick={() => fileInput.current?.click()}
      >
        <Paperclip className="h-5 w-5" />
      </Button>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void sendText(event);
          }
        }}
        rows={1}
        placeholder="Write a message…"
        className="max-h-28 min-h-10 flex-1 resize-none rounded-3xl border border-transparent bg-white px-4 py-2.5 text-sm text-[#111B21] outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      />
      {text.trim() ? (
        <Button type="submit" size="icon" aria-label="Send message" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      ) : (
        <Button
          type="button"
          size="icon"
          aria-label="Record a voice message"
          disabled={busy}
          onClick={startRecording}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
        </Button>
      )}
    </form>
  );
}
