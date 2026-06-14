import type { DotMask } from "../braille";

/** Processed input event delivered to components. */
export type BrailleInput =
  | { type: "dots"; mask: DotMask }
  | { type: "char"; char: string }
  | { type: "backspace" };

export type TransportKind = "ble" | "serial";

export type ConnectionStatus = "disconnected" | "connecting" | "connected";

export interface Transport {
  readonly kind: TransportKind;
  connect(onInput: (e: BrailleInput) => void, onDisconnect: () => void): Promise<void>;
  disconnect(): Promise<void>;
  sendCommand(cmd: number): void;
}
