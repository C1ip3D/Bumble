"use client";

import { useCallback, useState } from "react";
import { Eraser, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { BrailleCell } from "@/components/braille-cell";
import { useBrailleInput, useConnection } from "@/lib/connection/provider";
import {
  describeDots,
  letterToMask,
  maskToLetter,
  maskToUnicode,
  type DotMask,
} from "@/lib/braille";
import { speak, speakChar } from "@/lib/speech";
import type { BrailleInput } from "@/lib/connection/types";

export default function PracticePage() {
  const { status } = useConnection();
  const [text, setText] = useState("");
  const [lastMask, setLastMask] = useState<DotMask>(0);
  const [pendingMask, setPendingMask] = useState<DotMask>(0);
  const [readText, setReadText] = useState("hello");

  const handleBrailleEvent = useCallback((e: BrailleInput) => {
    if (e.type === "backspace") {
      setText((t) => t.slice(0, -1));
      speak("deleted");
      return;
    }
    let char: string | undefined;
    let mask: DotMask | undefined;
    if (e.type === "char") {
      char = e.char;
      mask = letterToMask(e.char);
    } else {
      mask = e.mask;
      char = maskToLetter(e.mask);
    }
    if (mask !== undefined) setLastMask(mask);
    if (char) {
      setText((t) => t + char);
      speakChar(char);
    } else if (e.type === "dots") {
      speak("unknown pattern");
    }
  }, []);

  const confirmPending = useCallback(() => {
    if (pendingMask === 0) return;
    handleBrailleEvent({ type: "dots", mask: pendingMask });
    setPendingMask(0);
  }, [pendingMask, handleBrailleEvent]);

  useBrailleInput(handleBrailleEvent);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-2 text-3xl font-bold tracking-tight">Free practice</h1>
      <p className="mb-6 text-muted-foreground">
        {status === "connected"
          ? "Your BumbleBoard is connected. Type away — every letter is spoken aloud."
          : "Connect your BumbleBoard (top right) to practice typing, or explore braille below."}
      </p>

      <Tabs defaultValue="write">
        <TabsList className="w-full">
          <TabsTrigger value="write" className="flex-1">Write braille → English</TabsTrigger>
          <TabsTrigger value="read" className="flex-1">English → braille</TabsTrigger>
        </TabsList>

        <TabsContent value="write">
          <Card>
            <CardHeader>
              <CardTitle>Live translation</CardTitle>
              <CardDescription>
                Letters you type on the BumbleBoard appear here and are read
                aloud as you go.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              <div
                aria-live="polite"
                aria-label="Translated text"
                className="min-h-28 rounded-xl border bg-muted/30 p-4 font-mono text-2xl break-words"
              >
                {text || <span className="text-muted-foreground">Waiting for input…</span>}
              </div>

              {/* Chord input — tap dots then press Enter (or use BumbleBoard + Enter key) */}
              <div className="flex flex-col items-center gap-3">
                <p className="text-sm text-muted-foreground">
                  Hold dots, then press Enter on your BumbleBoard — or tap dots below and press Enter
                </p>
                <BrailleCell
                  mask={pendingMask}
                  dotSize={28}
                  onChange={setPendingMask}
                  label="Tap dots to build a chord"
                />
                <Button
                  size="lg"
                  onClick={confirmPending}
                  disabled={pendingMask === 0}
                  aria-label="Confirm chord (Enter)"
                >
                  Enter
                </Button>
              </div>

              <div className="flex items-center gap-6">
                <BrailleCell mask={lastMask} label={`Last cell typed: ${maskToLetter(lastMask)?.toUpperCase() ?? "none"}`} />
                <div className="text-muted-foreground">
                  <div className="text-sm">Last letter</div>
                  <div className="text-4xl font-bold text-foreground">
                    {maskToLetter(lastMask)?.toUpperCase() ?? "—"}
                  </div>
                </div>
              </div>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => speak(text || "Nothing typed yet")}
                  disabled={!text}
                >
                  <Volume2 aria-hidden /> Read it all
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setText("");
                    setLastMask(0);
                    speak("Cleared");
                  }}
                  disabled={!text}
                >
                  <Eraser aria-hidden /> Clear
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="read">
          <Card>
            <CardHeader>
              <CardTitle>See any word in braille</CardTitle>
              <CardDescription>
                Type an English word to see and hear its braille cells.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <Label htmlFor="read-input">Word</Label>
                <input
                  id="read-input"
                  className="h-12 rounded-lg border bg-background px-4 text-lg"
                  value={readText}
                  onChange={(e) =>
                    setReadText(e.target.value.toLowerCase().replace(/[^a-z ]/g, ""))
                  }
                  placeholder="Type a word…"
                />
              </div>
              <div className="flex flex-wrap gap-4" aria-label={`Braille for ${readText}`}>
                {readText.split("").map((ch, i) =>
                  ch === " " ? (
                    <div key={i} className="w-8" aria-hidden />
                  ) : (
                    <button
                      key={i}
                      type="button"
                      className="flex flex-col items-center gap-2 rounded-xl p-1 focus-visible:ring-4 focus-visible:ring-ring focus-visible:outline-none"
                      onClick={() => speak(`${ch.toUpperCase()}: ${describeDots(ch)}`)}
                      aria-label={`${ch.toUpperCase()}: ${describeDots(ch)}. Click to hear.`}
                    >
                      <BrailleCell mask={letterToMask(ch) ?? 0} dotSize={18} />
                      <span className="font-mono text-sm font-bold">{ch.toUpperCase()}</span>
                    </button>
                  )
                )}
              </div>
              {readText && (
                <p className="font-mono text-3xl" aria-hidden>
                  {readText
                    .split("")
                    .map((ch) => (ch === " " ? " " : maskToUnicode(letterToMask(ch) ?? 0)))
                    .join("")}
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
