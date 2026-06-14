import type { BrailleInput } from "./types";

type State = "idle" | "sawD" | "dots" | "sawM" | "skipLine";

/**
 * ASCII stream parser for the ESP32 output protocol.
 *
 * Recognized inputs:
 *   D:XXXXXX\n  — 6 binary digits (dots 1–6) → { type: "dots", mask }
 *   0x20        — space                       → { type: "char", char: " " }
 *   0x08 / 0x7f — backspace / DEL             → { type: "backspace" }
 *   M:N\n       — mode-change notice          → silently consumed
 *   anything else                             → silently dropped
 *
 * The D: prefix disambiguates the letter 'd' (a valid braille output) from
 * the start of a dot-pattern message: if 'D'/'d' is not followed by ':' the
 * saved letter is emitted as a char and the current byte is reprocessed.
 */
export class BrailleStreamParser {
  private state: State = "idle";
  private dotBuf = "";
  private savedLetter = "";

  constructor(private readonly emit: (e: BrailleInput) => void) {}

  pushBytes(bytes: Uint8Array) {
    for (const byte of bytes) this.pushByte(byte);
  }

  private pushByte(byte: number) {
    const ch = String.fromCharCode(byte);

    switch (this.state) {
      case "idle":
        if (byte === 0x08 || byte === 0x7f) {
          this.emit({ type: "backspace" });
        } else if (byte === 0x20) {
          this.emit({ type: "char", char: " " });
        } else if (ch === "D" || ch === "d") {
          this.savedLetter = ch;
          this.state = "sawD";
        } else if (ch === "M") {
          this.state = "sawM";
        } else if (byte >= 0x21 && byte <= 0x7e) {
          this.emit({ type: "char", char: ch });
        }
        // newlines, CR, other control chars → drop
        break;

      case "sawD":
        if (ch === ":") {
          this.dotBuf = "";
          this.state = "dots";
        } else {
          // standalone 'd'/'D' braille letter
          this.emit({ type: "char", char: this.savedLetter.toLowerCase() });
          this.state = "idle";
          this.pushByte(byte);
        }
        break;

      case "dots":
        if (ch === "0" || ch === "1") {
          this.dotBuf += ch;
          if (this.dotBuf.length === 6) {
            let mask = 0;
            for (let i = 0; i < 6; i++) {
              if (this.dotBuf[i] === "1") mask |= 1 << i;
            }
            this.emit({ type: "dots", mask });
            this.state = "idle";
            this.dotBuf = "";
          }
        } else {
          this.state = "idle";
          this.dotBuf = "";
        }
        break;

      case "sawM":
        this.state = ch === ":" ? "skipLine" : "idle";
        if (this.state === "idle") this.pushByte(byte);
        break;

      case "skipLine":
        if (byte === 0x0a || byte === 0x0d) this.state = "idle";
        break;
    }
  }
}
