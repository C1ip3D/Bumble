/**
 * Learner progress persisted to localStorage: completed lessons, XP, streak.
 */

import { useSyncExternalStore } from "react";

const KEY = "braillekeys.progress";

export interface Progress {
  completedLessons: string[];
  xp: number;
  /** Consecutive days with at least one completed lesson. */
  streak: number;
  /** ISO date (yyyy-mm-dd) of the last day a lesson was completed. */
  lastActive: string | null;
}

const EMPTY: Progress = { completedLessons: [], xp: 0, streak: 0, lastActive: null };

export function loadProgress(): Progress {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    // corrupted storage — start over
  }
  return EMPTY;
}

function save(p: Progress) {
  localStorage.setItem(KEY, JSON.stringify(p));
  window.dispatchEvent(new CustomEvent("braillekeys:progress"));
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function completeLesson(lessonId: string, xpEarned: number): Progress {
  const p = loadProgress();
  const day = today();

  if (p.lastActive !== day) {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    p.streak = p.lastActive === yesterday ? p.streak + 1 : 1;
    p.lastActive = day;
  }

  if (!p.completedLessons.includes(lessonId)) {
    p.completedLessons.push(lessonId);
  }
  p.xp += xpEarned;
  save(p);
  return p;
}

export function isLessonCompleted(lessonId: string): boolean {
  return loadProgress().completedLessons.includes(lessonId);
}

/* ----- React binding (hydration-safe via useSyncExternalStore) ----- */

function subscribeProgress(cb: () => void) {
  window.addEventListener("braillekeys:progress", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("braillekeys:progress", cb);
    window.removeEventListener("storage", cb);
  };
}

// Snapshot must be referentially stable between events, so cache by raw value.
let snapshotRaw: string | null | undefined;
let snapshot: Progress = EMPTY;

function getProgressSnapshot(): Progress {
  const raw = localStorage.getItem(KEY);
  if (raw !== snapshotRaw) {
    snapshotRaw = raw;
    snapshot = loadProgress();
  }
  return snapshot;
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribeProgress, getProgressSnapshot, () => EMPTY);
}
