import type { BrailleInput } from "./types";

/**
 * Streaming parser for ESP32 output. Handles two message styles, in any mix,
 * with or without newlines:
 *
 *  - Translated characters: plain ASCII, e.g. `h`, `i`, ` `
 *  - Raw dot patterns:      `D:101000` (dots 1..6 as binary digits)
 *  - Backspace:             ASCII BS (0x08) or DEL (0x7f)
 *
 * Newlines and carriage returns are ignored as separators.
 */
export class BrailleStreamParser {
  private state: "idle" | "sawD" | "dots" = "idle";
  private dotBits = "";

  constructor(private readonly emit: (e: BrailleInput) => void) {}

  push(text: string) {
    for (const ch of text) {
      this.pushChar(ch);
    }
  }

  pushBytes(bytes: Uint8Array) {
    this.push(new TextDecoder().decode(bytes));
  }

  private pushChar(ch: string) {
    if (this.state === "sawD") {
      if (ch === ":") {
        this.state = "dots";
        this.dotBits = "";
        return;
      }
      // It was just a plain letter d/D after all.
      this.emitChar("d");
      this.state = "idle";
      // fall through to process ch normally
    }

    if (this.state === "dots") {
      if (ch === "0" || ch === "1") {
        this.dotBits += ch;
        if (this.dotBits.length === 6) {
          const mask = this.dotBits
            .split("")
            .reduce((m, bit, i) => (bit === "1" ? m | (1 << i) : m), 0);
          this.emit({ type: "dots", mask });
          this.state = "idle";
        }
        return;
      }
      // Malformed dots message — drop it and reprocess ch normally.
      this.state = "idle";
    }

    if (ch === "d" || ch === "D") {
      this.state = "sawD";
      return;
    }
    if (ch === "\b" || ch === "\x7f") {
      this.emit({ type: "backspace" });
      return;
    }
    if (/[a-zA-Z0-9 .,?!'-]/.test(ch)) {
      this.emitChar(ch);
    }
    // Everything else (newlines, control chars) is ignored.
  }

  /** Flush a pending lone 'd' (call when the stream goes quiet, optional). */
  flush() {
    if (this.state === "sawD") {
      this.emitChar("d");
    }
    this.state = "idle";
    this.dotBits = "";
  }

  private emitChar(char: string) {
    this.emit({ type: "char", char: char.toLowerCase() });
  }
}
