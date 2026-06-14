import { BrailleStreamParser } from "./parser";
import type { BrailleInput, Transport } from "./types";

/** Nordic UART Service — standard BLE serial for ESP32. */
const NUS_SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const NUS_RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e"; // browser → device (write)
const NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e"; // device → browser (notify)

export class BleTransport implements Transport {
  readonly kind = "ble" as const;
  private device: BluetoothDevice | null = null;
  private txChar: BluetoothRemoteGATTCharacteristic | null = null;
  private rxChar: BluetoothRemoteGATTCharacteristic | null = null;
  private parser: BrailleStreamParser | null = null;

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
    this.txChar = await service.getCharacteristic(NUS_TX);
    this.rxChar = await service.getCharacteristic(NUS_RX);

    this.txChar.addEventListener("characteristicvaluechanged", (event) => {
      const value = (event.target as BluetoothRemoteGATTCharacteristic).value;
      if (!value || !this.parser) return;
      this.parser.pushBytes(new Uint8Array(value.buffer));
    });
    await this.txChar.startNotifications();
  }

  sendCommand(cmd: number) {
    if (!this.rxChar) return;
    this.rxChar.writeValueWithoutResponse(new Uint8Array([cmd])).catch(() => {});
  }

  async disconnect() {
    try { await this.txChar?.stopNotifications(); } catch { /* already gone */ }
    this.device?.gatt?.disconnect();
    this.device = null;
    this.txChar = null;
    this.rxChar = null;
  }
}
