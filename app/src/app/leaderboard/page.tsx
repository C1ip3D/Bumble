"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildLeaderboard } from "@/lib/leaderboard";
import { useProgress } from "@/lib/progress";
import { cn } from "@/lib/utils";

const MEDALS = ["🥇", "🥈", "🥉"];

export default function LeaderboardPage() {
  const { xp } = useProgress();
  const rows = buildLeaderboard(xp);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-6">
        <Button asChild variant="ghost" size="sm">
          <Link href="/">
            <ArrowLeft aria-hidden /> Back
          </Link>
        </Button>
      </div>

      <h1 className="mb-2 text-3xl font-extrabold">Leaderboard</h1>
      <p className="mb-6 text-lg text-muted-foreground">
        This week&apos;s busiest bees, ranked by XP. Keep practicing to climb!
      </p>

      <ol className="flex flex-col gap-2">
        {rows.map((row, i) => (
          <li
            key={row.name + i}
            className={cn(
              "flex items-center gap-4 rounded-2xl border-2 px-4 py-3",
              row.you ? "border-honey bg-honey/10" : "border-border bg-card"
            )}
            aria-current={row.you ? "true" : undefined}
          >
            <span className="w-8 text-center text-xl font-extrabold tabular-nums" aria-label={`Rank ${i + 1}`}>
              {MEDALS[i] ?? i + 1}
            </span>
            <span aria-hidden className="text-2xl">{row.emoji}</span>
            <span className={cn("flex-1 text-lg font-bold", row.you && "text-honey")}>
              {row.name}
              {row.you && <span className="ml-2 rounded-md bg-honey px-2 py-0.5 text-xs text-white">YOU</span>}
            </span>
            <span className="text-lg font-extrabold tabular-nums">{row.xp} XP</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
