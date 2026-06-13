import type { DotMask } from "../braille";

/** An input event from the braille keyboard (or a fallback input). */
export type BrailleInput =
  | { type: "char"; char: string } // device already translated to a character
  | { type: "dots"; mask: DotMask } // raw dot pattern
  | { type: "backspace" };

export type TransportKind = "ble" | "serial" | "keyboard";

export type ConnectionStatus = "disconnected" | "connecting" | "connected";

export interface Transport {
  readonly kind: TransportKind;
  connect(
    onInput: (e: BrailleInput) => void,
    onDisconnect: () => void
  ): Promise<void>;
  disconnect(): Promise<void>;
}
