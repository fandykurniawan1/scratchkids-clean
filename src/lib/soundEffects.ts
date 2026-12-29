let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType = "sine",
  gainPeak = 0.08,
  delaySec = 0,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + durationSec);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore audio errors
  }
}

export function playNodeClickSound(muted: boolean): void {
  if (muted) return;
  playTone(520, 720, 0.07, "triangle", 0.07);
}

export function playLockedSound(muted: boolean): void {
  if (muted) return;
  playTone(220, 150, 0.1, "sine", 0.06);
}

export function playWinSound(muted: boolean, isBoss = false): void {
  if (muted) return;
  const notes = isBoss ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    playTone(freq, freq, 0.14, "triangle", 0.08, idx * 0.08);
  });
}

export function playSplashSound(muted: boolean): void {
  if (muted) return;
  // Bubble pop + bright splash chime
  playTone(360, 880, 0.09, "sine", 0.09, 0);
  playTone(620, 1040, 0.11, "triangle", 0.07, 0.06);
  playTone(880, 1180, 0.12, "sine", 0.06, 0.12);
}

export function playStreakChimeSound(muted: boolean, streak: number): void {
  if (muted) return;
  const step = Math.min(Math.max(streak, 1), 8) - 1;
  const semitoneRatio = Math.pow(2, step / 12);
  const base1 = 523.25 * semitoneRatio;
  const base2 = 659.25 * semitoneRatio;
  playTone(base1, base1 * 1.04, 0.11, "triangle", 0.08, 0);
  playTone(base2, base2 * 1.06, 0.15, "sine", 0.08, 0.07);
}

export function playSoftBoopSound(muted: boolean): void {
  if (muted) return;
  playTone(230, 165, 0.13, "sine", 0.065);
}
