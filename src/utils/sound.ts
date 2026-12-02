let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(
  freq: number,
  duration = 0.08,
  type: OscillatorType = 'sine',
  volume = 0.06,
  muted = false,
): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore audio errors
  }
}

export function playSelectSound(muted = false): void {
  playTone(520, 0.07, 'triangle', 0.06, muted);
}

export function playAdvanceSound(muted = false): void {
  playTone(620, 0.08, 'sine', 0.06, muted);
  setTimeout(() => playTone(780, 0.1, 'sine', 0.05, muted), 55);
}

export function playBidSound(muted = false): void {
  playTone(680, 0.06, 'triangle', 0.05, muted);
}

export function playWinSound(muted = false): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((note, idx) => {
    setTimeout(() => playTone(note, 0.16, 'triangle', 0.07, muted), idx * 90);
  });
}
