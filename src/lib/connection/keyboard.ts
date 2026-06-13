import type { BrailleInput, Transport } from "./types";

/**
 * Perkins-style chording on a regular QWERTY keyboard, for demoing without
 * the ESP32 hardware:
 *
 *   F = dot 1   D = dot 2   S = dot 3      (left hand)
 *   J = dot 4   K = dot 5   L = dot 6      (right hand)
 *
 * Hold any combination, release all keys to commit the cell.
 * Space = space, Backspace = delete.
 */
const KEY_TO_DOT: Record<string, number> = {
  f: 1,
  d: 2,
  s: 3,
  j: 4,
  k: 5,
  l: 6,
};

export class KeyboardTransport implements Transport {
  readonly kind = "keyboard" as const;
  private held = new Set<string>();
  private chordMask = 0;
  private onInput: ((e: BrailleInput) => void) | null = null;

  static isSupported(): boolean {
    return true;
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const target = e.target as HTMLElement | null;
    // Don't steal keys from form fields.
    if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

    const key = e.key.toLowerCase();
    if (key in KEY_TO_DOT) {
      e.preventDefault();
      this.held.add(key);
      this.chordMask |= 1 << (KEY_TO_DOT[key] - 1);
    } else if (key === " ") {
      e.preventDefault();
      this.onInput?.({ type: "char", char: " " });
    } else if (key === "backspace") {
      e.preventDefault();
      this.onInput?.({ type: "backspace" });
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    if (!(key in KEY_TO_DOT)) return;
    this.held.delete(key);
    if (this.held.size === 0 && this.chordMask !== 0) {
      this.onInput?.({ type: "dots", mask: this.chordMask });
      this.chordMask = 0;
    }
  };

  async connect(onInput: (e: BrailleInput) => void) {
    this.onInput = onInput;
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
  }

  async disconnect() {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    this.onInput = null;
    this.held.clear();
    this.chordMask = 0;
  }
}
