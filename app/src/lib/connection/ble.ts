import { BrailleStreamParser } from "./parser";
import type { BrailleInput, Transport } from "./types";

/** Nordic UART Service — the de-facto standard for ESP32 BLE serial. */
const NUS_SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e"; // device -> browser (notify)

export class BleTransport implements Transport {
  readonly kind = "ble" as const;
  private device: BluetoothDevice | null = null;
  private characteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private parser: BrailleStreamParser | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  static isSupported(): boolean {
    return typeof navigator !== "undefined" && "bluetooth" in navigator;
  }

  async connect(onInput: (e: BrailleInput) => void, onDisconnect: () => void) {
    this.parser = new BrailleStreamParser(onInput);

    this.device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [NUS_SERVICE] }],
      optionalServices: [NUS_SERVICE],
    });
    this.device.addEventListener("gattserverdisconnected", onDisconnect);

    const server = await this.device.gatt!.connect();
    const service = await server.getPrimaryService(NUS_SERVICE);
    this.characteristic = await service.getCharacteristic(NUS_TX);

    this.characteristic.addEventListener("characteristicvaluechanged", (event) => {
      const value = (event.target as BluetoothRemoteGATTCharacteristic).value;
      if (!value || !this.parser) return;
      this.parser.pushBytes(new Uint8Array(value.buffer));
      this.scheduleFlush();
    });
    await this.characteristic.startNotifications();
  }

  private scheduleFlush() {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => this.parser?.flush(), 80);
  }

  async disconnect() {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    try {
      await this.characteristic?.stopNotifications();
    } catch {
      // already gone
    }
    this.device?.gatt?.disconnect();
    this.device = null;
    this.characteristic = null;
  }
}
