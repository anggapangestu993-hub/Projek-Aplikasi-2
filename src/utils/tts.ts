import type { TtsAccent } from '../types/learning';

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation errors in restricted browsers
  }
}

export function speakEnglish(
  text: string,
  options: {
    accent?: TtsAccent;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (msg: string) => void;
  } = {}
): boolean {
  if (!isSpeechSynthesisSupported()) {
    options.onError?.('Browser Anda belum mendukung fitur Text-to-Speech bawaan.');
    return false;
  }

  const cleanText = text.trim();
  if (!cleanText) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const targetLang = options.accent ?? 'en-US';
    utterance.lang = targetLang;
    utterance.rate = options.rate ?? 0.95;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const exactVoice = voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
      const prefixVoice = voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split('-')[0]));
      if (exactVoice) {
        utterance.voice = exactVoice;
      } else if (prefixVoice) {
        utterance.voice = prefixVoice;
      }
    }

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onEnd?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options.onError?.('Gagal memutar audio TTS. Coba klik sekali lagi.');
    return false;
  }
}

/**
 * Plays a gentle two-tone chime using Web Audio API when a 60-minute study block completes.
 */
export function playCompletionChime(): void {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft triad
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.5);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

/**
 * Plays a soft, warm celebratory chime using Web Audio API when a daily session
 * finishes or when the user's daily streak increases.
 */
export function playCelebrationSound(kind: 'session' | 'streak'): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Gentle major-7th arpeggio for session completion, brighter pentatonic shimmer for streak
    const notes =
      kind === 'streak'
        ? [587.33, 739.99, 880.0, 987.77, 1174.66] // D5 -> F#5 -> A5 -> B5 -> D6
        : [523.25, 659.25, 783.99, 987.77, 1046.5]; // C5 -> E5 -> G5 -> B5 -> C6

    const step = kind === 'streak' ? 0.1 : 0.12;
    const peakGain = kind === 'streak' ? 0.08 : 0.075;

    notes.forEach((freq, idx) => {
      const startTime = now + idx * step;
      const isFinalNote = idx === notes.length - 1;
      const duration = isFinalNote ? 1.1 : 0.65;

      // Primary warm sine tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0008, startTime);
      gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);

      // Subtle soft octave overtone on the first and final notes for gentle shimmer
      if (idx === 0 || isFinalNote) {
        const overtone = ctx.createOscillator();
        const overtoneGain = ctx.createGain();
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, startTime);

        overtoneGain.gain.setValueAtTime(0.0005, startTime);
        overtoneGain.gain.exponentialRampToValueAtTime(peakGain * 0.18, startTime + 0.04);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration * 0.85);

        overtone.connect(overtoneGain);
        overtoneGain.connect(ctx.destination);
        overtone.start(startTime);
        overtone.stop(startTime + duration);
      }
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 2400);
  } catch {
    // Ignore audio context autoplay restrictions
  }
}
