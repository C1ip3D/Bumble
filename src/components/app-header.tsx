"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Flame, Star, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConnectDialog } from "@/components/connect-dialog";
import { Mascot } from "@/components/mascot";
import { useProgress } from "@/lib/progress";
import {
  isSpeechEnabled,
  setSpeechEnabled,
  speak,
  subscribeSpeechPrefs,
} from "@/lib/speech";

export function AppHeader() {
  const progress = useProgress();
  const soundOn = useSyncExternalStore(subscribeSpeechPrefs, isSpeechEnabled, () => true);

  function toggleSound() {
    setSpeechEnabled(!soundOn);
    if (!soundOn) speak("Sound on");
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4">
        <Link
          href="/"
          className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-duo-green"
          aria-label="BrailleKeys home"
        >
          <Mascot className="size-10" />
          BrailleKeys
        </Link>

        <div className="flex items-center gap-2">
          <Badge
            variant="secondary"
            className="gap-1 bg-transparent text-sm font-extrabold text-duo-orange"
            aria-label={`${progress.streak} day streak`}
          >
            <Flame className="size-5 fill-duo-orange text-duo-orange" aria-hidden />
            {progress.streak}
          </Badge>
          <Badge
            variant="secondary"
            className="gap-1 bg-transparent text-sm font-extrabold text-duo-blue"
            aria-label={`${progress.xp} experience points`}
          >
            <Star className="size-5 fill-duo-blue text-duo-blue" aria-hidden />
            {progress.xp} XP
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSound}
            aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
            aria-pressed={soundOn}
          >
            {soundOn ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
          </Button>
          <ConnectDialog />
        </div>
      </div>
    </header>
  );
}
