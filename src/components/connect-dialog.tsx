"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bluetooth, Cable, Keyboard, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useConnection } from "@/lib/connection/provider";
import { speak } from "@/lib/speech";
import type { TransportKind } from "@/lib/connection/types";

const LABELS: Record<TransportKind, string> = {
  ble: "Bluetooth",
  serial: "USB",
  keyboard: "Keyboard",
};

export function ConnectDialog() {
  const { status, transportKind, connect, disconnect, bleSupported, serialSupported } =
    useConnection();
  const [open, setOpen] = useState(false);

  async function handleConnect(kind: TransportKind) {
    try {
      await connect(kind);
      setOpen(false);
      const msg =
        kind === "keyboard"
          ? "Keyboard mode on. Use F, D, S and J, K, L as the six braille dots. Hold keys together, release to type."
          : `${LABELS[kind]} connected. Your braille keyboard is ready.`;
      toast.success(msg);
      speak(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connection failed";
      // User cancelling the browser picker is not an error worth announcing.
      if (!/cancel|No port selected|chooser/i.test(msg)) {
        toast.error(msg);
        speak(`Connection failed. ${msg}`);
      }
    }
  }

  async function handleDisconnect() {
    await disconnect();
    toast.info("Disconnected");
    speak("Disconnected");
  }

  if (status === "connected" && transportKind) {
    return (
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="border-green-600 text-green-700 dark:text-green-400">
          <span className="mr-1 inline-block size-2 rounded-full bg-green-500" aria-hidden />
          {LABELS[transportKind]} connected
        </Badge>
        <Button variant="ghost" size="sm" onClick={handleDisconnect} aria-label="Disconnect braille keyboard">
          <Unplug aria-hidden />
        </Button>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={status === "connecting"} aria-label="Connect braille keyboard">
          <Bluetooth aria-hidden />
          {status === "connecting" ? (
            "Connecting…"
          ) : (
            <>
              <span className="sm:hidden">Connect</span>
              <span className="hidden sm:inline">Connect keyboard</span>
            </>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect your braille keyboard</DialogTitle>
          <DialogDescription>
            Connect the BrailleKeys device over Bluetooth or USB, or practice with
            your computer keyboard.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Button
            size="lg"
            className="h-16 justify-start text-base"
            onClick={() => handleConnect("ble")}
            disabled={!bleSupported}
          >
            <Bluetooth className="size-6" aria-hidden />
            <span className="flex flex-col items-start">
              Bluetooth (BLE)
              <span className="text-xs font-normal opacity-80">
                {bleSupported ? "Pair wirelessly with the ESP32" : "Not supported in this browser — use Chrome"}
              </span>
            </span>
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="h-16 justify-start text-base"
            onClick={() => handleConnect("serial")}
            disabled={!serialSupported}
          >
            <Cable className="size-6" aria-hidden />
            <span className="flex flex-col items-start">
              USB cable
              <span className="text-xs font-normal opacity-80">
                {serialSupported ? "Plug the ESP32 into a USB port" : "Not supported in this browser — use Chrome"}
              </span>
            </span>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-16 justify-start text-base"
            onClick={() => handleConnect("keyboard")}
          >
            <Keyboard className="size-6" aria-hidden />
            <span className="flex flex-col items-start">
              Computer keyboard
              <span className="text-xs font-normal opacity-80">
                F D S / J K L act as dots 1-6 (no hardware needed)
              </span>
            </span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
