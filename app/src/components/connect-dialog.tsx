"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bluetooth, Cable, Unplug } from "lucide-react";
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
};

export function ConnectDialog() {
  const { status, transportKind, connect, disconnect, bleSupported, serialSupported } =
    useConnection();
  const [open, setOpen] = useState(false);

  async function handleConnect(kind: TransportKind) {
    try {
      await connect(kind);
      setOpen(false);
      const msg = `${LABELS[kind]} connected. Your BumbleBoard is ready.`;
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
      <div className="flex items-center gap-4">
        <Badge variant="outline" className="border-green-600 text-green-700 dark:text-green-400 text-xl py-2 px-4 rounded-xl">
          <span className="mr-3 inline-block size-4 rounded-full bg-green-500" aria-hidden />
          {LABELS[transportKind]} connected
        </Badge>
        <Button variant="ghost" className="size-16" onClick={handleDisconnect} aria-label="Disconnect BumbleBoard">
          <Unplug className="size-8" aria-hidden />
        </Button>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="text-2xl py-8 px-6 rounded-2xl" disabled={status === "connecting"} aria-label="Connect BumbleBoard">
          <Bluetooth className="size-8 mr-2" aria-hidden />
          {status === "connecting" ? (
            "Connecting…"
          ) : (
            <>
              <span className="sm:hidden">Connect</span>
              <span className="hidden sm:inline">Connect BumbleBoard</span>
            </>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl p-8 gap-8">
        <DialogHeader className="gap-4">
          <DialogTitle className="text-3xl font-extrabold">Connect your BumbleBoard</DialogTitle>
          <DialogDescription className="text-xl">
            Connect the Bumble device over Bluetooth or USB.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Button
            size="lg"
            className="h-auto min-h-20 py-4 justify-start text-lg whitespace-normal text-left"
            onClick={() => handleConnect("ble")}
            disabled={!bleSupported}
          >
            <Bluetooth className="size-8 mr-4 shrink-0" aria-hidden />
            <span className="flex flex-col items-start gap-1">
              <span>Bluetooth (BLE)</span>
              <span className="text-sm font-semibold opacity-80 normal-case tracking-normal">
                {bleSupported ? "Pair wirelessly with the ESP32" : "Not supported in this browser — use Chrome"}
              </span>
            </span>
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="h-auto min-h-20 py-4 justify-start text-lg whitespace-normal text-left"
            onClick={() => handleConnect("serial")}
            disabled={!serialSupported}
          >
            <Cable className="size-8 mr-4 shrink-0" aria-hidden />
            <span className="flex flex-col items-start gap-1">
              <span>USB cable</span>
              <span className="text-sm font-semibold opacity-80 normal-case tracking-normal">
                {serialSupported ? "Plug the ESP32 into a USB port" : "Not supported in this browser — use Chrome"}
              </span>
            </span>
          </Button>

        </div>
      </DialogContent>
    </Dialog>
  );
}
