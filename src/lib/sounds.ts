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

const VOLUME_KEY = "jumbocm_sound_volume";
const DEFAULT_VOLUME = 0.8;

/** The customer's alert volume (0–1), shared by the chime and the ringtone. */
export function getSoundVolume(): number {
  if (typeof window === "undefined") return DEFAULT_VOLUME;
  try {
    const raw = window.localStorage.getItem(VOLUME_KEY);
    if (raw === null) return DEFAULT_VOLUME;
    const value = Number(raw);
    if (!Number.isFinite(value)) return DEFAULT_VOLUME;
    return Math.min(1, Math.max(0, value));
  } catch {
    return DEFAULT_VOLUME;
  }
}

/** Stores the alert volume and applies it to the live audio bus. */
export function setSoundVolume(value: number) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : DEFAULT_VOLUME));
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(VOLUME_KEY, String(clamped));
    } catch {
      /* private mode: the volume lasts for this session only */
    }
  }
  if (bus) bus.gain.value = 0.85 * clamped;
}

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
    bus.gain.value = 0.85 * getSoundVolume();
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
 * The app's built-in notification sound: a bright, warm C-major arpeggio
 * (C6 → E6 → G6) over a soft body note, with a quiet octave shimmer on top.
 * It reads as a modern smartphone alert without being shrill, and every note
 * decays exponentially so nothing clicks.
 */
export function playNotificationSound() {
  if (typeof window === "undefined") return;
  const now = Date.now();
  // One chime per burst, even when several events land together.
  if (now - lastMessageSound < 600) return;
  lastMessageSound = now;
  const ctx = ensureContext();
  if (!ctx) return;
  const at = ctx.currentTime + 0.02;
  // Warm body an octave-and-a-half below the melody, keeps it full on phone speakers.
  tone(ctx, { freq: 261.63, at, duration: 0.5, level: 0.06, partials: [1, 2] });
  tone(ctx, { freq: 1046.5, at, duration: 0.46, level: 0.16, partials: [1, 2] });
  tone(ctx, { freq: 1318.51, at: at + 0.085, duration: 0.52, level: 0.15, partials: [1, 2] });
  tone(ctx, { freq: 1567.98, at: at + 0.17, duration: 0.85, level: 0.14, partials: [1, 2, 3] });
  tone(ctx, { freq: 3135.96, at: at + 0.17, duration: 0.42, level: 0.03 });
}

/**
 * The admin console alert: a two-tone announcement chime (D6 answered by A5)
 * with a warm body underneath, played twice. It is deliberately the loudest
 * voice in the app and nothing like a phone ringtone, so a new chat, deposit or
 * withdrawal request is heard across a room even on a small phone speaker.
 */
function adminPhrase(ctx: AudioContext, at: number, level: number) {
  const master = ctx.createGain();
  master.gain.value = level;
  master.connect(output(ctx));

  // A short echo tail gives the chime presence without turning it into a ringtone.
  const delay = ctx.createDelay(0.4);
  delay.delayTime.value = 0.17;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.18;
  const wet = ctx.createGain();
  wet.gain.value = 0.26;
  delay.connect(feedback).connect(delay);
  delay.connect(wet).connect(master);

  const bell = (freq: number, offset: number, duration: number, noteLevel: number) => {
    tone(ctx, {
      freq,
      at: at + offset,
      duration,
      level: noteLevel,
      type: "triangle",
      partials: [1, 2, 3],
      attack: 0.006,
      destination: master,
    });
    tone(ctx, {
      freq,
      at: at + offset,
      duration: duration * 0.8,
      level: noteLevel * 0.45,
      type: "sine",
      partials: [1, 2, 4],
      attack: 0.005,
      destination: delay,
    });
  };

  bell(1174.66, 0, 0.42, 0.34);
  bell(880, 0.26, 0.9, 0.3);
  // Body an octave and a half down: keeps it full and carries on a phone speaker.
  tone(ctx, {
    freq: 293.66,
    at,
    duration: 1.15,
    level: 0.1,
    partials: [1, 2],
    destination: master,
  });
}

/** One professional, loud admin alert (two chime phrases, ~2 s). */
export function playAdminAlertSound() {
  if (typeof window === "undefined") return;
  const ctx = ensureContext();
  if (!ctx) return;
  const at = ctx.currentTime + 0.02;
  adminPhrase(ctx, at, 1);
  adminPhrase(ctx, at + 1.05, 1);
}

let adminAlertTimer: number | null = null;

/**
 * Keeps repeating the admin alert until stopped, so a request that nobody is
 * looking at cannot be missed. Used while the alert banner is on screen.
 */
export function startAdminAlertLoop(repeats = 3, gapMs = 9000) {
  if (typeof window === "undefined") return;
  stopAdminAlertLoop();
  let left = Math.max(1, repeats);
  const tick = () => {
    playAdminAlertSound();
    left -= 1;
    if (left > 0) adminAlertTimer = window.setTimeout(tick, gapMs);
  };
  tick();
}

/** Silences the repeating admin alert (banner dismissed or opened). */
export function stopAdminAlertLoop() {
  if (adminAlertTimer !== null) {
    window.clearTimeout(adminAlertTimer);
    adminAlertTimer = null;
  }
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

/** One incoming ring cycle: a bright, warm bell phrase with a soft echo. */
function ringCycle(ctx: AudioContext, at: number, level: number) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(level, at);
  master.connect(output(ctx));
  ringGains.push(master);

  // A short echo tail so the phrase rings out like a real phone, not a beep.
  const delay = ctx.createDelay(0.8);
  delay.delayTime.value = 0.24;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.24;
  const wet = ctx.createGain();
  wet.gain.value = 0.34;
  delay.connect(feedback).connect(delay);
  delay.connect(wet).connect(master);

  /** A struck bell note: triangle body plus airy sine partials. */
  const bell = (freq: number, offset: number, duration: number, noteLevel: number) => {
    tone(ctx, {
      freq,
      at: at + offset,
      duration,
      level: noteLevel,
      type: "triangle",
      partials: [1, 2, 3],
      attack: 0.008,
      destination: master,
    });
    tone(ctx, {
      freq,
      at: at + offset,
      duration: duration * 0.9,
      level: noteLevel * 0.5,
      type: "sine",
      partials: [1, 2, 4],
      attack: 0.006,
      destination: delay,
    });
  };

  // Rising phrase (C6 → E6 → G6) answered by a gentle fall back home.
  bell(1046.5, 0, 0.5, 0.26);
  bell(1318.51, 0.14, 0.5, 0.23);
  bell(1567.98, 0.28, 0.85, 0.21);
  bell(1318.51, 0.9, 0.45, 0.15);
  bell(1046.5, 1.04, 0.95, 0.18);

  // Warm body an octave and a half down: full on a small phone speaker.
  tone(ctx, {
    freq: 261.63,
    at,
    duration: 1.95,
    level: 0.07,
    partials: [1, 2],
    destination: master,
  });
  // A quiet octave shimmer marks it as a smartphone ring.
  tone(ctx, { freq: 2093, at: at + 0.28, duration: 0.5, level: 0.03, destination: master });
}

/** One preview cycle, so the customer can hear the ringtone in Settings. */
export function previewRingtone() {
  if (typeof window === "undefined") return;
  stopRingtone();
  const ctx = ensureContext();
  if (!ctx) return;
  ringCycle(ctx, ctx.currentTime + 0.02, getSoundVolume());
}

/** Ringback the caller hears: the familiar double tone, 1 s on, 2 s off. */
function ringbackCycle(ctx: AudioContext, at: number) {
  const level = 0.22 * getSoundVolume();
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.06);
  gain.gain.setValueAtTime(level, at + 0.9);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.05);
  gain.connect(output(ctx));
  ringGains.push(gain);

  for (const [freq, mix] of [
    [440, 0.5],
    [480, 0.5],
    [880, 0.07],
  ] as const) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const voice = ctx.createGain();
    voice.gain.value = mix;
    osc.connect(voice).connect(gain);
    osc.start(at);
    osc.stop(at + 1.1);
  }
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
      // Full-scale ringtone: the master bus still applies the customer's volume.
      ringCycle(current, at, getSoundVolume());
      if ("vibrate" in navigator) {
        try {
          navigator.vibrate([500, 220, 500, 220, 500]);
        } catch {
          /* vibration is optional */
        }
      }
    } else {
      ringbackCycle(current, at);
    }
  };

  burst();
  ringTimer = window.setInterval(burst, kind === "incoming" ? 2800 : 3000);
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
  const stopping = ringGains;
  if (ctx) {
    for (const gain of stopping) {
      try {
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setValueAtTime(0, ctx.currentTime);
      } catch {
        /* the node may already be released */
      }
    }
  }
  ringGains = [];
  if (stopping.length) {
    // Let the mute land, then free the nodes so the echo cannot linger.
    window.setTimeout(() => {
      for (const gain of stopping) {
        try {
          gain.disconnect();
        } catch {
          /* already disconnected */
        }
      }
    }, 120);
  }
}
