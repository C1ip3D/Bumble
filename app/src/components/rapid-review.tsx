"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Timer, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BrailleCell } from "@/components/braille-cell";
import { buildRapidQuestions, getUnit, type Exercise } from "@/lib/lessons";
import { completeRapid, useProgress } from "@/lib/progress";
import { describeDots, letterToMask, type DotMask } from "@/lib/braille";
import { speak, speakChar } from "@/lib/speech";
import { cn } from "@/lib/utils";

const DURATION = 45; // seconds

type RapidQ = Extract<Exercise, { kind: "read" | "listen" | "wordRead" | "symbolRead" }>;

function answerOf(q: RapidQ): string {
  return q.kind === "wordRead" ? q.word : q.kind === "symbolRead" ? q.label : q.letter;
}

export function RapidReview({ unitId }: { unitId: string }) {
  const unit = getUnit(unitId);
  const { bestRapid } = useProgress();

  return unit ? (
    <RapidGame
      key={unit.id}
      unitId={unit.id}
      unitTitle={unit.title}
      color={unit.color}
      best={bestRapid[unit.id] ?? 0}
      questions={() => buildRapidQuestions(unit) as RapidQ[]}
    />
  ) : (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <p className="text-lg">That challenge could not be found.</p>
      <Button asChild className="mt-4">
        <Link href="/">Back to lessons</Link>
      </Button>
    </div>
  );
}

function RapidGame({
  unitId,
  unitTitle,
  color,
  best,
  questions,
}: {
  unitId: string;
  unitTitle: string;
  color: string;
  best: number;
  questions: () => RapidQ[];
}) {
  const [phase, setPhase] = useState<"intro" | "playing" | "done">("intro");
  const [queue] = useState(questions);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [flash, setFlash] = useState<"correct" | "wrong" | null>(null);
  const recorded = useRef(false);

  const q = queue[index];
  const honey = score * 3;
  const xp = score * 5;

  const finish = useCallback(() => {
    if (recorded.current) return;
    recorded.current = true;
    setPhase("done");
    completeRapid(unitId, score, score * 5, score * 3);
    speak(`Time! You answered ${score} correct. You earned ${score * 3} honey.`, { interrupt: true });
  }, [unitId, score]);

  // Countdown timer while playing.
  useEffect(() => {
    if (phase !== "playing") return;
    if (timeLeft <= 0) {
      finish();
      return;
    }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, timeLeft, finish]);

  // Speak each question as it appears.
  useEffect(() => {
    if (phase !== "playing" || !q) return;
    if (q.kind === "listen") speak(`Which letter is ${describeDots(q.letter)}?`);
    else if (q.kind === "read") speak("Which letter?");
    else if (q.kind === "wordRead") speak("Which word?");
    else speak("Which symbol?");
  }, [phase, index, q]);

  function start() {
    setPhase("playing");
    speak("Go! Answer as many as you can.", { interrupt: true });
  }

  function pick(choice: string) {
    if (phase !== "playing" || !q) return;
    const correct = choice === answerOf(q);
    if (correct) {
      setScore((s) => s + 1);
      setFlash("correct");
    } else {
      setFlash("wrong");
    }
    setTimeout(() => setFlash(null), 220);
    setIndex((i) => (i + 1 < queue.length ? i + 1 : 0));
  }

  /* ----- intro ----- */
  if (phase === "intro") {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 px-4 py-16 text-center">
        <div aria-hidden className="text-6xl">⏱️🐝</div>
        <h1 className="text-3xl font-extrabold">Rapid Review</h1>
        <p className="text-lg text-muted-foreground">
          {unitTitle}: answer as many as you can in <strong>{DURATION} seconds</strong>. Each correct
          answer is <strong>+3 🍯</strong> and <strong>+5 XP</strong>.
        </p>
        {best > 0 && <p className="font-bold">Your best: {best} correct</p>}
        <div className="flex gap-3">
          <Button size="lg" onClick={start} style={{ backgroundColor: color }} className="text-white">
            <Timer aria-hidden /> Start challenge
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/">Back</Link>
          </Button>
        </div>
      </div>
    );
  }

  /* ----- done ----- */
  if (phase === "done") {
    const beatBest = score > best;
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 px-4 py-16 text-center">
        <div aria-hidden className="text-6xl">{beatBest ? "🏆" : "🎉"}</div>
        <h1 className="text-3xl font-extrabold">{beatBest ? "New best!" : "Time's up!"}</h1>
        <p className="text-xl">
          You answered <strong>{score}</strong> correct.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <span className="rounded-2xl border-2 border-border bg-card px-5 py-3 text-xl font-extrabold">⭐ {xp} XP</span>
          <span className="rounded-2xl border-2 border-border bg-card px-5 py-3 text-xl font-extrabold text-honey">🍯 +{honey} Honey</span>
        </div>
        <div className="flex gap-3">
          <Button size="lg" onClick={() => window.location.reload()} style={{ backgroundColor: color }} className="text-white">
            Play again
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/">Back to lessons</Link>
          </Button>
        </div>
      </div>
    );
  }

  /* ----- playing ----- */
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-6">
      {/* Top bar: quit + timer + score */}
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label="Quit challenge">
          <Link href="/">
            <X aria-hidden />
          </Link>
        </Button>
        <div
          className="h-4 flex-1 overflow-hidden rounded-full bg-muted"
          role="timer"
          aria-label={`${timeLeft} seconds left`}
        >
          <div
            className="h-full rounded-full transition-[width] duration-1000 ease-linear"
            style={{ width: `${(timeLeft / DURATION) * 100}%`, backgroundColor: timeLeft <= 10 ? "#ff4b4b" : color }}
          />
        </div>
        <span className="w-10 text-center text-lg font-extrabold tabular-nums">{timeLeft}</span>
        <span className="rounded-xl bg-honey/15 px-3 py-1 text-lg font-extrabold text-honey" aria-live="polite">
          {score}
        </span>
      </div>

      <div
        className={cn(
          "rounded-3xl border-4 p-2 transition-colors",
          flash === "correct" && "border-green-500",
          flash === "wrong" && "border-red-500",
          !flash && "border-transparent"
        )}
      >
        <RapidQuestion q={q} onPick={pick} />
      </div>
    </div>
  );
}

function RapidQuestion({ q, onPick }: { q: RapidQ; onPick: (choice: string) => void }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-5 p-6">
        <h2 className="text-lg font-semibold">
          {q.kind === "read"
            ? "Which letter is this?"
            : q.kind === "listen"
              ? "Which letter do you hear?"
              : q.kind === "wordRead"
                ? "Which word is this?"
                : "Which symbol is this?"}
        </h2>

        {q.kind === "read" && <BrailleCell mask={letterToMask(q.letter)!} dotSize={28} />}
        {q.kind === "listen" && (
          <Button variant="outline" size="lg" onClick={() => speak(describeDots(q.letter))} aria-label="Play the dots again">
            <Volume2 aria-hidden className="size-6" /> Play dots
          </Button>
        )}
        {q.kind === "wordRead" && <RapidBrailleWord text={q.word} />}
        {q.kind === "symbolRead" && (
          <div className="flex gap-2">
            {q.masks.map((m: DotMask, i: number) => (
              <BrailleCell key={i} mask={m} dotSize={20} />
            ))}
          </div>
        )}

        <div className="grid w-full max-w-sm grid-cols-2 gap-3" role="group" aria-label="Answer choices">
          {q.choices.map((choice) => (
            <Button
              key={choice}
              size="lg"
              variant="outline"
              className="h-14 text-xl font-bold"
              onClick={() => onPick(choice)}
              onFocus={() => (choice.length === 1 ? speakChar(choice) : speak(choice))}
            >
              {choice.length === 1 && /[a-z]/.test(choice) ? choice.toUpperCase() : choice}
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function RapidBrailleWord({ text }: { text: string }) {
  return (
    <div className="flex gap-1.5" role="img" aria-label="A braille word">
      {text.split("").map((ch, i) => (
        <BrailleCell key={i} mask={letterToMask(ch) ?? 0} dotSize={14} />
      ))}
    </div>
  );
}
