export interface SoundEngine {
  unlock(): void;
  setMuted(muted: boolean): void;
  readonly muted: boolean;
  tick(): void;
  land(): void;
  stolen(): void;
  celebrate(): void;
}

export type AudioContextLike = Pick<
  AudioContext,
  'currentTime' | 'destination' | 'state' | 'resume' | 'createOscillator' | 'createGain'
>;

export interface SoundEngineOptions {
  createContext?: () => AudioContextLike | null;
  now?: () => number;
}

function defaultCreateContext(): AudioContextLike | null {
  try {
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return Ctor ? new Ctor() : null;
  } catch {
    return null;
  }
}

const LAND_NOTES = [523.25, 659.25, 783.99, 1046.5] as const;
const TICK_THROTTLE_MS = 30;

export function createSoundEngine(options?: SoundEngineOptions): SoundEngine {
  const createContext = options?.createContext ?? defaultCreateContext;
  const now = options?.now ?? (() => performance.now());

  let ctx: AudioContextLike | null | undefined;
  let isMuted = false;
  let lastTickAt = -Infinity;

  function ensureContext(): AudioContextLike | null {
    if (ctx === undefined) {
      ctx = createContext();
    }
    if (ctx && ctx.state === 'suspended') {
      try {
        void ctx.resume().catch(() => {});
      } catch {
        // Ignore resume errors
      }
    }
    return ctx;
  }

  function playNote(
    audio: AudioContextLike,
    type: OscillatorType,
    freq: number,
    startTime: number,
    durationSec: number,
    peakGain: number,
  ): void {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.01, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.01);
  }

  function playArpeggio(audio: AudioContextLike, startTime: number): number {
    const noteLen = 0.12;
    LAND_NOTES.forEach((freq, idx) => {
      playNote(audio, 'triangle', freq, startTime + idx * noteLen, noteLen, 0.18);
    });
    return startTime + LAND_NOTES.length * noteLen;
  }

  return {
    get muted() {
      return isMuted;
    },

    setMuted(muted: boolean) {
      isMuted = muted;
    },

    unlock() {
      if (isMuted) return;
      ensureContext();
    },

    tick() {
      if (isMuted) return;
      const t = now();
      if (t - lastTickAt < TICK_THROTTLE_MS) return;
      lastTickAt = t;

      const audio = ensureContext();
      if (!audio) return;
      playNote(audio, 'square', 1800, audio.currentTime, 0.03, 0.07);
    },

    land() {
      if (isMuted) return;
      const audio = ensureContext();
      if (!audio) return;
      playArpeggio(audio, audio.currentTime);
    },

    stolen() {
      if (isMuted) return;
      const audio = ensureContext();
      if (!audio) return;

      const t0 = audio.currentTime;
      // Sawtooth siren 600 <-> 1200 Hz, two sweeps over 1.2s
      const siren = audio.createOscillator();
      const sirenGain = audio.createGain();
      siren.type = 'sawtooth';
      siren.frequency.setValueAtTime(600, t0);
      siren.frequency.linearRampToValueAtTime(1200, t0 + 0.3);
      siren.frequency.linearRampToValueAtTime(600, t0 + 0.6);
      siren.frequency.linearRampToValueAtTime(1200, t0 + 0.9);
      siren.frequency.linearRampToValueAtTime(600, t0 + 1.2);
      sirenGain.gain.setValueAtTime(0.0001, t0);
      sirenGain.gain.linearRampToValueAtTime(0.14, t0 + 0.05);
      sirenGain.gain.setValueAtTime(0.14, t0 + 1.12);
      sirenGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
      siren.connect(sirenGain);
      sirenGain.connect(audio.destination);
      siren.start(t0);
      siren.stop(t0 + 1.22);

      // Square sting 220 -> 110 Hz over 0.4s
      const stingStart = t0 + 1.2;
      const sting = audio.createOscillator();
      const stingGain = audio.createGain();
      sting.type = 'square';
      sting.frequency.setValueAtTime(220, stingStart);
      sting.frequency.exponentialRampToValueAtTime(110, stingStart + 0.4);
      stingGain.gain.setValueAtTime(0.0001, stingStart);
      stingGain.gain.linearRampToValueAtTime(0.16, stingStart + 0.02);
      stingGain.gain.exponentialRampToValueAtTime(0.0001, stingStart + 0.4);
      sting.connect(stingGain);
      stingGain.connect(audio.destination);
      sting.start(stingStart);
      sting.stop(stingStart + 0.42);
    },

    celebrate() {
      if (isMuted) return;
      const audio = ensureContext();
      if (!audio) return;

      const t1 = playArpeggio(audio, audio.currentTime);
      const t2 = playArpeggio(audio, t1);
      // 1046.5 / 1318.5 Hz trill for 0.6s (6 alternating 100ms notes)
      const trillNotes = [1046.5, 1318.5, 1046.5, 1318.5, 1046.5, 1318.5];
      trillNotes.forEach((freq, idx) => {
        playNote(audio, 'triangle', freq, t2 + idx * 0.1, 0.1, 0.16);
      });
    },
  };
}
