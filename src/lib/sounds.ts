// Client-only notification sounds. Everything is synthesized with the Web Audio
// API, so the app ships no audio files: a bold two-note chime for new support
// messages and a real phone ring for voice calls.

type AudioContextCtor = typeof AudioContext;

export type RingKind = "incoming" | "outgoing";

let context: AudioContext | null = null;
let unlockBound = false;
let ringTimer: number | null = null;
let ringKind: RingKind | null = null;
let ringGains: GainNode[] = [];
let lastMessageSound = 0;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!ctor) return null;
  if (!context) context = new ctor();
  return context;
}

/** Browsers only allow audio after a gesture, so unlock on the first one. */
function bindUnlock() {
  if (unlockBound || typeof window === "undefined") return;
  unlockBound = true;
  const unlock = () => {
    if (context && context.state === "suspended") void context.resume().catch(() => {});
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock);
  window.addEventListener("touchstart", unlock, { passive: true });
}

function ensureContext(): AudioContext | null {
  const ctx = audioContext();
  if (!ctx) return null;
  bindUnlock();
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

/** A bell note: a sine fundamental plus softer partials, with a natural decay. */
function bell(
  ctx: AudioContext,
  at: number,
  freq: number,
  duration: number,
  level: number,
  partials: number[] = [1, 2, 3],
) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  gain.connect(ctx.destination);
  partials.forEach((partial, index) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq * partial, at);
    const mix = ctx.createGain();
    mix.gain.setValueAtTime(index === 0 ? 1 : 0.3 / index, at);
    osc.connect(mix).connect(gain);
    osc.start(at);
    osc.stop(at + duration + 0.05);
  });
}

/** Bold, professional two-note chime for a new support message. */
export function playMessageSound() {
  if (typeof window === "undefined") return;
  const now = Date.now();
  // One chime per burst, even when several events land together.
  if (now - lastMessageSound < 500) return;
  lastMessageSound = now;
  const ctx = ensureContext();
  if (!ctx) return;
  const at = ctx.currentTime + 0.02;
  // A warm low body under a bright G5 → C6 bell.
  bell(ctx, at, 261.63, 0.32, 0.16, [1, 2]);
  bell(ctx, at, 783.99, 0.42, 0.3);
  bell(ctx, at + 0.14, 1046.5, 0.62, 0.34);
}

/** The classic ring: dual tone with a 20 Hz tremolo, like a ringing handset. */
function ringBurst(ctx: AudioContext, at: number, duration: number, level: number) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, at);
  master.gain.linearRampToValueAtTime(level, at + 0.02);
  master.gain.setValueAtTime(level, at + duration - 0.1);
  master.gain.linearRampToValueAtTime(0, at + duration);
  master.connect(ctx.destination);
  ringGains.push(master);

  for (const freq of [440, 480]) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, at);
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(20, at);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0.45, at);
    const tremolo = ctx.createGain();
    tremolo.gain.setValueAtTime(0.55, at);
    lfo.connect(depth).connect(tremolo.gain);
    osc.connect(tremolo).connect(master);
    osc.start(at);
    lfo.start(at);
    osc.stop(at + duration + 0.05);
    lfo.stop(at + duration + 0.05);
  }
}

/** Ringback tone the caller hears while the other side is being rung. */
function ringbackBurst(ctx: AudioContext, at: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.2, at + 0.03);
  gain.gain.setValueAtTime(0.2, at + 0.9);
  gain.gain.linearRampToValueAtTime(0, at + 1);
  gain.connect(ctx.destination);
  ringGains.push(gain);
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(425, at);
  osc.connect(gain);
  osc.start(at);
  osc.stop(at + 1.05);
}

/** Starts the ring loop. Incoming calls ring loudly; outgoing calls ring back. */
export function startRingtone(kind: RingKind = "incoming") {
  if (typeof window === "undefined") return;
  if (ringKind === kind) return;
  stopRingtone();
  const ctx = ensureContext();
  if (!ctx) return;
  ringKind = kind;

  const burst = () => {
    const current = context;
    if (!ringKind || !current) return;
    ringGains = [];
    const at = current.currentTime + 0.02;
    if (kind === "incoming") ringBurst(current, at, 1.4, 0.22);
    else ringbackBurst(current, at);
  };

  burst();
  ringTimer = window.setInterval(burst, kind === "incoming" ? 3200 : 3000);
  if (kind === "incoming" && "vibrate" in navigator) {
    try {
      navigator.vibrate([400, 200, 400, 200, 400]);
    } catch {
      /* vibration is optional */
    }
  }
}

/** Silences the ring loop immediately. */
export function stopRingtone() {
  if (typeof window !== "undefined") {
    if (ringTimer !== null) {
      window.clearInterval(ringTimer);
      ringTimer = null;
    }
    if ("vibrate" in navigator) {
      try {
        navigator.vibrate(0);
      } catch {
        /* vibration is optional */
      }
    }
  }
  ringKind = null;
  const ctx = context;
  if (ctx) {
    for (const gain of ringGains) {
      try {
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setValueAtTime(0, ctx.currentTime);
      } catch {
        /* the node may already be released */
      }
    }
  }
  ringGains = [];
}
