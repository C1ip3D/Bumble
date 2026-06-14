/**
 * Learner progress persisted to localStorage: completed lessons, XP, streak,
 * the Honey currency wallet, owned shop prizes, and best Rapid Review scores.
 */

import { useSyncExternalStore } from "react";

const KEY = "bumble.progress";

export interface Progress {
  completedLessons: string[];
  xp: number;
  /** Honey — the spendable currency, earned by accuracy. */
  honey: number;
  /** Shop prize ids the learner has unlocked. */
  prizes: string[];
  /** Consecutive days with at least one completed lesson. */
  streak: number;
  /** ISO date (yyyy-mm-dd) of the last day a lesson was completed. */
  lastActive: string | null;
  /** Best Rapid Review score per unit id. */
  bestRapid: Record<string, number>;
}

const EMPTY: Progress = {
  completedLessons: [],
  xp: 0,
  honey: 0,
  prizes: [],
  streak: 0,
  lastActive: null,
  bestRapid: {},
};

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
  window.dispatchEvent(new CustomEvent("bumble:progress"));
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Bump the daily streak if this is the first activity today. */
function touchStreak(p: Progress) {
  const day = today();
  if (p.lastActive !== day) {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    p.streak = p.lastActive === yesterday ? p.streak + 1 : 1;
    p.lastActive = day;
  }
}

export function completeLesson(lessonId: string, xpEarned: number, honeyEarned = 0): Progress {
  const p = loadProgress();
  touchStreak(p);
  if (!p.completedLessons.includes(lessonId)) p.completedLessons.push(lessonId);
  p.xp += xpEarned;
  p.honey += honeyEarned;
  save(p);
  return p;
}

/** Record a Rapid Review run; keeps the best score and adds rewards. */
export function completeRapid(unitId: string, score: number, xpEarned: number, honeyEarned: number): Progress {
  const p = loadProgress();
  touchStreak(p);
  p.xp += xpEarned;
  p.honey += honeyEarned;
  p.bestRapid = { ...p.bestRapid, [unitId]: Math.max(p.bestRapid[unitId] ?? 0, score) };
  save(p);
  return p;
}

/** Try to buy a prize; returns true if affordable and newly owned. */
export function buyPrize(id: string, cost: number): boolean {
  const p = loadProgress();
  if (p.prizes.includes(id) || p.honey < cost) return false;
  p.honey -= cost;
  p.prizes.push(id);
  save(p);
  return true;
}

export function isLessonCompleted(lessonId: string): boolean {
  return loadProgress().completedLessons.includes(lessonId);
}

/* ----- React binding (hydration-safe via useSyncExternalStore) ----- */

function subscribeProgress(cb: () => void) {
  window.addEventListener("bumble:progress", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("bumble:progress", cb);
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
