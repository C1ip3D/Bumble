import { BrailleStreamParser } from "./parser";
import type { BrailleInput, Transport } from "./types";

const BAUD_RATE = 115200;

export class SerialTransport implements Transport {
  readonly kind = "serial" as const;
  private port: SerialPort | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private parser: BrailleStreamParser | null = null;
  private closing = false;

  static isSupported(): boolean {
    return typeof navigator !== "undefined" && "serial" in navigator;
  }

  async connect(onInput: (e: BrailleInput) => void, onDisconnect: () => void) {
    this.parser = new BrailleStreamParser(onInput);
    this.closing = false;

    this.port = await navigator.serial.requestPort();
    await this.port.open({ baudRate: BAUD_RATE });

    if (this.port.writable) {
      this.writer = this.port.writable.getWriter();
    }

    void this.readLoop(onDisconnect);
  }

  private async readLoop(onDisconnect: () => void) {
    try {
      while (this.port?.readable && !this.closing) {
        this.reader = this.port.readable.getReader();
        try {
          for (;;) {
            const { value, done } = await this.reader.read();
            if (done) break;
            if (value && this.parser) this.parser.pushBytes(value);
          }
        } finally {
          this.reader.releaseLock();
          this.reader = null;
        }
      }
    } catch {
      // Device unplugged or read failed.
    } finally {
      if (!this.closing) onDisconnect();
    }
  }

  sendCommand(cmd: number) {
    if (!this.writer) return;
    this.writer.write(new Uint8Array([cmd])).catch(() => {});
  }

  async disconnect() {
    this.closing = true;
    try { await this.reader?.cancel(); } catch { /* already done */ }
    try { this.writer?.releaseLock(); } catch { /* already released */ }
    try { await this.port?.close(); } catch { /* already closed */ }
    this.port = null;
    this.writer = null;
  }
}
