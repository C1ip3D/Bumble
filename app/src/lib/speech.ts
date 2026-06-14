/**
 * Thin wrapper around the Web Speech API. All app audio goes through here so
 * the sound toggle and rate preference apply globally.
 */

// Chrome loads voices asynchronously. Call getVoices() early to kick off that
// process so the first speak() call isn't delayed or silently dropped.
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.getVoices();
}

const PREF_KEY = "bumble.speech";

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

// Chrome bug: cancel() is not fully synchronous — queuing a new utterance in
// the same tick after cancel() silently drops it. We defer by 50 ms and track
// the pending timer so rapid interrupt calls don't stack.
let _pendingSpeak: ReturnType<typeof setTimeout> | null = null;

export function speak(text: string, opts: SpeakOptions = {}) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (!prefs.enabled || !text) return;
  const { interrupt = true, rate = prefs.rate, pitch = 1 } = opts;

  const enqueue = () => {
    // Chrome bug: speechSynthesis pauses when the tab loses focus and never
    // self-recovers; resuming before each speak unblocks the queue.
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.pitch = pitch;
    // Explicitly request English so Chrome doesn't fall back to a wrong-locale
    // voice or fail silently when the system language isn't English.
    utterance.lang = "en-US";
    window.speechSynthesis.speak(utterance);
  };

  if (interrupt) {
    if (_pendingSpeak) clearTimeout(_pendingSpeak);
    window.speechSynthesis.cancel();
    _pendingSpeak = setTimeout(() => {
      _pendingSpeak = null;
      enqueue();
    }, 50);
  } else {
    enqueue();
  }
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
