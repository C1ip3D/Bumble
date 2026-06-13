/**
 * Thin wrapper around the Web Speech API. All app audio goes through here so
 * the sound toggle and rate preference apply globally.
 */

const PREF_KEY = "braillekeys.speech";

type SpeechPrefs = { enabled: boolean; rate: number };

function loadPrefs(): SpeechPrefs {
  if (typeof window === "undefined") return { enabled: true, rate: 1 };
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (raw) return { enabled: true, rate: 1, ...JSON.parse(raw) };
  } catch {
    // fall through to defaults
  }
  return { enabled: true, rate: 1 };
}

let prefs = loadPrefs();

const prefListeners = new Set<() => void>();

export function subscribeSpeechPrefs(cb: () => void): () => void {
  prefListeners.add(cb);
  return () => prefListeners.delete(cb);
}

export function isSpeechEnabled(): boolean {
  return prefs.enabled;
}

export function setSpeechEnabled(enabled: boolean) {
  prefs = { ...prefs, enabled };
  localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  if (!enabled) stopSpeaking();
  prefListeners.forEach((cb) => cb());
}

export interface SpeakOptions {
  /** Cancel anything currently being spoken first. Default true. */
  interrupt?: boolean;
  rate?: number;
  pitch?: number;
}

export function speak(text: string, opts: SpeakOptions = {}) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (!prefs.enabled || !text) return;
  const { interrupt = true, rate = prefs.rate, pitch = 1 } = opts;
  if (interrupt) window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = rate;
  utterance.pitch = pitch;
  window.speechSynthesis.speak(utterance);
}

/** Speak a single character clearly ("A", "B", ... or "space"). */
export function speakChar(ch: string, opts: SpeakOptions = {}) {
  const spoken = ch === " " ? "space" : ch.toUpperCase();
  speak(spoken, opts);
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
