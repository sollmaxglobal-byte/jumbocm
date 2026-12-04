// Client-only notification sounds. Everything is synthesized with the Web Audio
// API, so the app ships no audio files. All voices run through one master bus
// with a compressor, which keeps the chime and the ringtone at the same
// perceived loudness without ever clipping.

type AudioContextCtor = typeof AudioContext;

export type RingKind = "incoming" | "outgoing";

let context: AudioContext | null = null;
let bus: GainNode | null = null;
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

/** Master output: gentle gain plus a compressor that evens out every voice. */
function output(ctx: AudioContext): AudioNode {
  if (!bus) {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.knee.value = 26;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.25;
    bus = ctx.createGain();
    bus.gain.value = 0.85;
    bus.connect(compressor).connect(ctx.destination);
  }
  return bus;
}

function ensureContext(): AudioContext | null {
  const ctx = audioContext();
  if (!ctx) return null;
  bindUnlock();
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

type ToneOptions = {
  freq: number;
  at: number;
  duration: number;
  level: number;
  type?: OscillatorType;
  attack?: number;
  /** Harmonic partials (1 = fundamental). Higher partials are quieter. */
  partials?: number[];
  destination?: AudioNode;
  /** Optional pitch slide, used for short UI blips. */
  glideTo?: number;
};

/** One voiced note with a smooth attack and an exponential tail. */
function tone(ctx: AudioContext, options: ToneOptions) {
  const out = options.destination ?? output(ctx);
  const attack = Math.min(options.attack ?? 0.012, options.duration * 0.4);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, options.at);
  gain.gain.exponentialRampToValueAtTime(Math.max(options.level, 0.0002), options.at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, options.at + options.duration);
  gain.connect(out);

  for (const partial of options.partials ?? [1]) {
    const osc = ctx.createOscillator();
    osc.type = options.type ?? "sine";
    osc.frequency.setValueAtTime(options.freq * partial, options.at);
    if (options.glideTo) {
      osc.frequency.exponentialRampToValueAtTime(
        options.glideTo * partial,
        options.at + options.duration,
      );
    }
    const mix = ctx.createGain();
    mix.gain.value = 1 / (partial * partial);
    osc.connect(mix).connect(gain);
    osc.start(options.at);
    osc.stop(options.at + options.duration + 0.06);
  }
}

/**
 * New support message: a warm F-major "ding-dong" — a soft body note, a bright
 * fifth and a quiet octave shimmer on top.
 */
export function playMessageSound() {
  if (typeof window === "undefined") return;
  const now = Date.now();
  // One chime per burst, even when several events land together.
  if (now - lastMessageSound < 600) return;
  lastMessageSound = now;
  const ctx = ensureContext();
  if (!ctx) return;
  const at = ctx.currentTime + 0.02;
  tone(ctx, { freq: 174.61, at, duration: 0.38, level: 0.07, partials: [1, 2] });
  tone(ctx, { freq: 698.46, at, duration: 0.5, level: 0.17, partials: [1, 2, 3] });
  tone(ctx, { freq: 1046.5, at: at + 0.12, duration: 0.72, level: 0.15, partials: [1, 2] });
  tone(ctx, { freq: 2093, at: at + 0.12, duration: 0.34, level: 0.035 });
}

/** Soft confirmation blip when the user's own message leaves the device. */
export function playSendSound() {
  if (typeof window === "undefined") return;
  const ctx = ensureContext();
  if (!ctx) return;
  const at = ctx.currentTime + 0.01;
  tone(ctx, {
    freq: 1046.5,
    glideTo: 1568,
    at,
    duration: 0.1,
    level: 0.06,
    type: "triangle",
  });
}

/** Two rising notes the moment a call connects. */
export function playCallConnectedSound() {
  if (typeof window === "undefined") return;
  const ctx = ensureContext();
  if (!ctx) return;
  const at = ctx.currentTime + 0.02;
  tone(ctx, { freq: 783.99, at, duration: 0.16, level: 0.1, partials: [1, 2] });
  tone(ctx, { freq: 1174.66, at: at + 0.11, duration: 0.24, level: 0.09, partials: [1, 2] });
}

/** Two falling notes when a call ends. */
export function playCallEndedSound() {
  if (typeof window === "undefined") return;
  const ctx = ensureContext();
  if (!ctx) return;
  const at = ctx.currentTime + 0.02;
  tone(ctx, { freq: 783.99, at, duration: 0.16, level: 0.08, partials: [1, 2] });
  tone(ctx, { freq: 587.33, at: at + 0.12, duration: 0.26, level: 0.08, partials: [1, 2] });
}

/** One ring cycle: the classic dual tone, a soft tremolo and a bright sparkle. */
function ringCycle(ctx: AudioContext, at: number, level: number) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, at);
  master.gain.exponentialRampToValueAtTime(level, at + 0.035);
  master.gain.setValueAtTime(level, at + 1.3);
  master.gain.exponentialRampToValueAtTime(0.0001, at + 1.55);
  master.connect(output(ctx));
  ringGains.push(master);

  const tremolo = ctx.createGain();
  tremolo.gain.value = 0.72;
  const lfo = ctx.createOscillator();
  lfo.type = "sine";
  lfo.frequency.value = 18;
  const depth = ctx.createGain();
  depth.gain.value = 0.26;
  lfo.connect(depth).connect(tremolo.gain);
  tremolo.connect(master);
  lfo.start(at);
  lfo.stop(at + 1.7);

  for (const freq of [440, 480]) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const mix = ctx.createGain();
    mix.gain.value = 0.45;
    osc.connect(mix).connect(tremolo);
    osc.start(at);
    osc.stop(at + 1.7);
  }

  // A short high ping so it reads as a smartphone ring, not a landline.
  const sparkle = ctx.createOscillator();
  sparkle.type = "triangle";
  sparkle.frequency.value = 1318.5;
  const sparkleGain = ctx.createGain();
  sparkleGain.gain.setValueAtTime(0.0001, at);
  sparkleGain.gain.exponentialRampToValueAtTime(0.06, at + 0.05);
  sparkleGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
  sparkle.connect(sparkleGain).connect(master);
  sparkle.start(at);
  sparkle.stop(at + 0.6);
}

/** Ringback the caller hears: a single soft tone, 1 s on, 2 s off. */
function ringbackCycle(ctx: AudioContext, at: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.11, at + 0.05);
  gain.gain.setValueAtTime(0.11, at + 0.85);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 1);
  gain.connect(output(ctx));
  ringGains.push(gain);

  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.value = 425;
  const harmonic = ctx.createOscillator();
  harmonic.type = "sine";
  harmonic.frequency.value = 850;
  const harmonicGain = ctx.createGain();
  harmonicGain.gain.value = 0.18;
  osc.connect(gain);
  harmonic.connect(harmonicGain).connect(gain);
  osc.start(at);
  harmonic.start(at);
  osc.stop(at + 1.05);
  harmonic.stop(at + 1.05);
}

/** Starts the ring loop. Incoming calls ring; outgoing calls ring back. */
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
    if (kind === "incoming") {
      ringCycle(current, at, 0.2);
      if ("vibrate" in navigator) {
        try {
          navigator.vibrate([450, 200, 450]);
        } catch {
          /* vibration is optional */
        }
      }
    } else {
      ringbackCycle(current, at);
    }
  };

  burst();
  ringTimer = window.setInterval(burst, kind === "incoming" ? 3000 : 3000);
}

/** Silences the ring loop immediately, without a click. */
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
