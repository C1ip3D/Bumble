"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { BleTransport } from "./ble";
import { SerialTransport } from "./serial";
import type {
  BrailleInput,
  ConnectionStatus,
  Transport,
  TransportKind,
} from "./types";

type InputListener = (e: BrailleInput) => void;

interface ConnectionContextValue {
  status: ConnectionStatus;
  transportKind: TransportKind | null;
  connect(kind: TransportKind): Promise<void>;
  disconnect(): Promise<void>;
  subscribe(listener: InputListener): () => void;
  sendCommand(cmd: number): void;
  bleSupported: boolean;
  serialSupported: boolean;
}

const ConnectionContext = createContext<ConnectionContextValue | null>(null);

const subscribeNever = () => () => {};

export function ConnectionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [transportKind, setTransportKind] = useState<TransportKind | null>(null);
  const transportRef = useRef<Transport | null>(null);
  const listenersRef = useRef<Set<InputListener>>(new Set());

  const bleSupported = useSyncExternalStore(
    subscribeNever,
    () => BleTransport.isSupported(),
    () => false
  );
  const serialSupported = useSyncExternalStore(
    subscribeNever,
    () => SerialTransport.isSupported(),
    () => false
  );

  const dispatch = useCallback((e: BrailleInput) => {
    listenersRef.current.forEach((l) => l(e));
  }, []);

  const disconnect = useCallback(async () => {
    const t = transportRef.current;
    transportRef.current = null;
    setStatus("disconnected");
    setTransportKind(null);
    if (t) await t.disconnect();
  }, []);

  const connect = useCallback(
    async (kind: TransportKind) => {
      await disconnect();
      const transport: Transport =
        kind === "ble" ? new BleTransport() : new SerialTransport();

      setStatus("connecting");
      try {
        await transport.connect(dispatch, () => {
          if (transportRef.current === transport) {
            transportRef.current = null;
            setStatus("disconnected");
            setTransportKind(null);
          }
        });
        transportRef.current = transport;
        setStatus("connected");
        setTransportKind(kind);
      } catch (err) {
        setStatus("disconnected");
        setTransportKind(null);
        throw err;
      }
    },
    [disconnect, dispatch]
  );

  const subscribe = useCallback((listener: InputListener) => {
    listenersRef.current.add(listener);
    return () => listenersRef.current.delete(listener);
  }, []);

  const sendCommand = useCallback((cmd: number) => {
    transportRef.current?.sendCommand(cmd);
  }, []);

  return (
    <ConnectionContext.Provider
      value={{
        status,
        transportKind,
        connect,
        disconnect,
        subscribe,
        sendCommand,
        bleSupported,
        serialSupported,
      }}
    >
      {children}
    </ConnectionContext.Provider>
  );
}

export function useConnection(): ConnectionContextValue {
  const ctx = useContext(ConnectionContext);
  if (!ctx) throw new Error("useConnection must be used within ConnectionProvider");
  return ctx;
}

/** Subscribe to braille input for the lifetime of the component. */
export function useBrailleInput(listener: InputListener | null) {
  const { subscribe } = useConnection();
  const listenerRef = useRef(listener);

  useEffect(() => {
    listenerRef.current = listener;
  });

  useEffect(() => {
    return subscribe((e) => listenerRef.current?.(e));
  }, [subscribe]);
}
