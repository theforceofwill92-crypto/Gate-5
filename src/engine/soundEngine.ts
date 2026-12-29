/**
 * Turf & Track Commissioner — Synthesized Web Audio Foley Engine
 * Zero-asset procedural sound cues respecting browser autoplay policies via lazy
 * AudioContext unlock and persisting user mute preferences in LocalStorage.
 */

const SOUND_MUTE_STORAGE_KEY = 'ttc_sound_muted_v1';

let sharedAudioCtx: AudioContext | null = null;
let cachedMuted: boolean | null = null;

function readMutedFromStorage(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isSoundMuted(): boolean {
  if (cachedMuted === null) {
    cachedMuted = readMutedFromStorage();
  }
  return cachedMuted;
}

export function setSoundMuted(muted: boolean): void {
  cachedMuted = muted;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function toggleSoundMuted(): boolean {
  const next = !isSoundMuted();
  setSoundMuted(next);
  return next;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!sharedAudioCtx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      sharedAudioCtx = new AudioCtor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {
        // Ignore resume failure prior to user gesture.
      });
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/** Lazily unlocks the shared Web Audio context on first user click or keypress. */
export function unlockAudio(): void {
  if (isSoundMuted()) return;
  getAudioContext();
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/** Metallic spring-release clang when the starting gate doors fly open. */
export function playStartingGateClang(): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // Metallic ring partials
    [740, 1185, 1620].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.16);
      gain.gain.setValueAtTime(idx === 0 ? 0.045 : 0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    });

    // Latch burst
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.09);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.setValueAtTime(2.8, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  } catch {
    // Gracefully skip if audio node scheduling fails.
  }
}

/** Rhythmic low-pass filtered turf hoof pulse scaled by race pace intensity (0.2–1.0). */
export function playFurlongHoofPulse(intensity = 0.6): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const power = Math.max(0.2, Math.min(1.0, intensity));
    const now = ctx.currentTime;
    const offsets = [0, 0.085];

    offsets.forEach((offset, idx) => {
      const start = now + offset;
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.065);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(190 + power * 240 - idx * 35, start);
      filter.Q.setValueAtTime(1.4, start);

      const gain = ctx.createGain();
      const peak = (0.045 + power * 0.06) * (idx === 0 ? 1 : 0.72);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.065);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(start);
    });
  } catch {
    // Gracefully skip on audio scheduling errors.
  }
}

/** Twin burnished-brass chime signaling a close margin / photo finish. */
export function playPhotoFinishChime(): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    [0, 0.14].forEach((delay, idx) => {
      const t = now + delay;
      const base = idx === 0 ? 880 : 1174.66;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(base, t);
      overtone.frequency.setValueAtTime(base * 2.01, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.48);

      osc.connect(gain);
      overtone.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      overtone.start(t);
      osc.stop(t + 0.5);
      overtone.stop(t + 0.5);
    });
  } catch {
    // Gracefully skip on audio scheduling errors.
  }
}

/** Warm wood-block double tap for stewards' inquiries, film-room rulings, and summit votes. */
export function playStewardGavel(): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    [0, 0.13].forEach((delay, idx) => {
      const t = now + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 290 : 255, t);
      osc.frequency.exponentialRampToValueAtTime(115, t + 0.09);

      gain.gain.setValueAtTime(idx === 0 ? 0.095 : 0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  } catch {
    // Gracefully skip on audio scheduling errors.
  }
}

/** Sharp three-beat cadence knock when the auctioneer hammers down a yearling lot. */
export function playAuctionHammer(): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const knocks = [
      { delay: 0, freq: 340, peak: 0.075 },
      { delay: 0.11, freq: 370, peak: 0.085 },
      { delay: 0.25, freq: 245, peak: 0.115 },
    ];
    knocks.forEach(({ delay, freq, peak }) => {
      const t = now + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(92, t + 0.075);

      gain.gain.setValueAtTime(peak, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    });
  } catch {
    // Gracefully skip on audio scheduling errors.
  }
}

/** Subtle brass tap cue for navigation changes. */
export function playUiTap(): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  } catch {
    // Gracefully skip on audio scheduling errors.
  }
}

/** Soft ascending chord cue when saving or exporting charter state. */
export function playSaveChime(): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.14);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  } catch {
    // Gracefully skip on audio scheduling errors.
  }
}
