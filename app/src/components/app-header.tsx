"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Flame, Star, Trophy, Volume2, VolumeX } from "lucide-react";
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
      <div className="mx-auto flex h-32 max-w-4xl items-center justify-between gap-3 px-8">
        <Link
          href="/"
          className="flex items-center gap-4 text-5xl font-extrabold tracking-tight text-foreground"
          aria-label="Bumble home"
        >
          <Mascot className="size-20" />
          Bumble
        </Link>

        <div className="flex items-center gap-3">
          <Badge
            variant="secondary"
            className="gap-2 bg-transparent text-2xl font-extrabold text-honey"
            aria-label={`${progress.streak} day streak`}
          >
            <Flame className="size-9 fill-honey text-honey" aria-hidden />
            {progress.streak}
          </Badge>
          <Badge
            variant="secondary"
            className="gap-2 bg-transparent text-2xl font-extrabold text-foreground"
            aria-label={`${progress.xp} experience points`}
          >
            <Star className="size-9 fill-gold text-gold stroke-foreground" aria-hidden />
            {progress.xp}
          </Badge>
          <Link
            href="/shop"
            className="flex items-center gap-2 rounded-xl px-2 py-1 text-2xl font-extrabold text-honey hover:bg-accent"
            aria-label={`${progress.honey} honey. Open the shop.`}
          >
            <span aria-hidden className="text-3xl">🍯</span>
            {progress.honey}
          </Link>
          <Button asChild variant="ghost" size="icon" className="size-14" aria-label="Leaderboard">
            <Link href="/leaderboard">
              <Trophy className="size-9" aria-hidden />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-14"
            onClick={toggleSound}
            aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
            aria-pressed={soundOn}
          >
            {soundOn ? <Volume2 className="size-9" aria-hidden /> : <VolumeX className="size-9" aria-hidden />}
          </Button>
          <ConnectDialog />
        </div>
      </div>
    </header>
  );
}
