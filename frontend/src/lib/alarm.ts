import type { AlarmSoundType } from "./settings";

export function playTone(
  ctx: AudioContext,
  freq: number,
  durationMs: number,
  volumePct: number,
  type: OscillatorType = "square"
): void {
  const gainLevel = Math.max(0, Math.min(1, volumePct / 100)) * 0.45;
  if (gainLevel <= 0) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(gainLevel, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + durationMs / 1000);
}

export function triggerAlarmPulse(
  ctx: AudioContext,
  sound: AlarmSoundType,
  volumePct: number
): void {
  if (ctx.state === "suspended") {
    void ctx.resume();
  }

  if (sound === "Beep") {
    playTone(ctx, 880, 220, volumePct, "square");
    return;
  }

  if (sound === "Car Horn") {
    playTone(ctx, 340, 320, volumePct, "sawtooth");
    playTone(ctx, 425, 320, volumePct, "sawtooth");
    return;
  }

  // Voice Alert with audio beep fallback
  playTone(ctx, 740, 140, volumePct * 0.7, "triangle");
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    if (!window.speechSynthesis.speaking) {
      const utterance = new SpeechSynthesisUtterance("Wake up! Drowsiness detected.");
      utterance.volume = Math.max(0, Math.min(1, volumePct / 100));
      utterance.rate = 1.08;
      utterance.pitch = 1.05;
      window.speechSynthesis.speak(utterance);
    }
  }
}

export function playAlarmPreview(sound: AlarmSoundType, volumePct: number): void {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  triggerAlarmPulse(ctx, sound, volumePct);
  window.setTimeout(() => {
    void ctx.close();
  }, 1500);
}

export function stopVoiceAlerts(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
