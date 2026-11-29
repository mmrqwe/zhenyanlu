import { getSoundMuted, setSoundMuted } from './storage.js';

let audioCtx = null;
let muted = getSoundMuted();

function ensureContext() {
  if (muted) {
    return null;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(ctx, { freq, type = 'sine', start, duration, peak = 0.08, endFreq = null }) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function playFilteredNoise(ctx, { start, duration, filterFreq, q = 2.5, peak = 0.05 }) {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, start);
  filter.Q.value = q;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + duration * 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(start);
  source.stop(start + duration + 0.02);
}

/**
 * Return current mute state.
 *
 * @returns {boolean}
 */
export function isMuted() {
  return muted;
}

/**
 * Toggle and persist mute state.
 *
 * @returns {boolean} The updated mute state.
 */
export function toggleMute() {
  muted = !muted;
  setSoundMuted(muted);
  if (!muted) {
    playClick();
  }
  return muted;
}

/**
 * Play a subtle tactile click sound.
 */
export function playClick() {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, { freq: 620, endFreq: 380, start: now, duration: 0.055, peak: 0.04 });
}

/**
 * Play a soft paper-riffle shuffle sound when charging the deck.
 */
export function playShuffle() {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playFilteredNoise(ctx, { start: now, duration: 0.08, filterFreq: 1600, q: 2.2, peak: 0.055 });
  playFilteredNoise(ctx, { start: now + 0.07, duration: 0.09, filterFreq: 2100, q: 2.4, peak: 0.045 });
}

/**
 * Play a gentle whoosh as a card launches onto the stage.
 */
export function playLaunch() {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playFilteredNoise(ctx, { start: now, duration: 0.16, filterFreq: 1150, q: 1.4, peak: 0.04 });
}

/**
 * Play a crisp card flip snap paired with a tier-specific pentatonic chime.
 *
 * @param {'poem' | 'original' | 'digest'} tier
 */
export function playFlip(tier = 'original') {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  playFilteredNoise(ctx, { start: now, duration: 0.06, filterFreq: 2500, q: 3, peak: 0.05 });

  // Pentatonic frequencies (D4, F#4, A4, D5, E5)
  const chords = {
    poem: [587.33, 739.99, 880.0, 1174.66],
    original: [440.0, 587.33, 880.0],
    digest: [392.0, 587.33],
  };
  const notes = chords[tier] || chords.original;

  notes.forEach((freq, idx) => {
    playTone(ctx, {
      freq,
      type: idx === 0 ? 'triangle' : 'sine',
      start: now + idx * 0.055,
      duration: 0.42 + idx * 0.08,
      peak: tier === 'poem' ? 0.05 : 0.038,
    });
  });
}
