import { useSyncExternalStore } from "react";

export type VisionProfile =
  | "blind"
  | "deaf"
  | "deafblind"
  | "sighted-braille"
  | "sighted-morse";

const VALID_PROFILES: VisionProfile[] = [
  "blind",
  "deaf",
  "deafblind",
  "sighted-braille",
  "sighted-morse",
];

const KEY = "bumble.profile";
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function getVisionProfile(): VisionProfile | null {
  if (typeof window === "undefined") return null;
  const v = localStorage.getItem(KEY);
  return (VALID_PROFILES as string[]).includes(v ?? "") ? (v as VisionProfile) : null;
}

export function setVisionProfile(v: VisionProfile): void {
  localStorage.setItem(KEY, v);
  notify();
}

export function clearVisionProfile(): void {
  localStorage.removeItem(KEY);
  notify();
}

export function subscribeProfile(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useVisionProfile(): VisionProfile | null {
  return useSyncExternalStore(subscribeProfile, getVisionProfile, () => null);
}
