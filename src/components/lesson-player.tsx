"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BrailleCell } from "@/components/braille-cell";
import {
  buildExercises,
  exercisePrompt,
  getLesson,
  getNextLesson,
  getUnitForLesson,
  type Exercise,
} from "@/lib/lessons";
import {
  describeDots,
  letterToMask,
  maskToLetter,
  type DotMask,
} from "@/lib/braille";
import { completeLesson } from "@/lib/progress";
import { speak, speakChar } from "@/lib/speech";
import { useBrailleInput, useConnection } from "@/lib/connection/provider";
import type { BrailleInput } from "@/lib/connection/types";
import { cn } from "@/lib/utils";

const XP_PER_CORRECT = 10;

type Feedback =
  | { state: "none" }
  | { state: "correct"; message: string }
  | { state: "wrong"; message: string };

export function LessonPlayer({ lessonId }: { lessonId: string }) {
  const lesson = getLesson(lessonId)!;
  const unit = getUnitForLesson(lessonId);

  const [exercises, setExercises] = useState<Exercise[]>(() => buildExercises(lesson));
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>({ state: "none" });
  const [xp, setXp] = useState(0);
  const [misses, setMisses] = useState(0);
  const [wordPos, setWordPos] = useState(0);
  const [inputMask, setInputMask] = useState<DotMask>(0);
  const [finished, setFinished] = useState(false);

  const exercise = exercises[index];
  const { status: connStatus } = useConnection();

  // Speak each new exercise's prompt.
  useEffect(() => {
    if (finished || !exercise) return;
    speak(exercisePrompt(exercise));
  }, [finished, exercise]);

  const advance = useCallback(() => {
    setFeedback({ state: "none" });
    setMisses(0);
    setWordPos(0);
    setInputMask(0);
    if (index + 1 >= exercises.length) {
      setFinished(true);
      const earned = xp;
      completeLesson(lessonId, earned);
      speak(
        `Lesson complete! You earned ${earned} experience points. Great work!`,
        { interrupt: true }
      );
    } else {
      setIndex((i) => i + 1);
    }
  }, [index, exercises.length, xp, lessonId]);

  const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    };
  }, []);

  const handleCorrect = useCallback(
    (detail?: string) => {
      setXp((x) => x + XP_PER_CORRECT);
      const message = detail ?? "Correct!";
      setFeedback({ state: "correct", message });
      speak(`Correct! ${detail ?? ""}`);
      autoAdvanceTimer.current = setTimeout(advance, 1600);
    },
    [advance]
  );

  const handleWrongAttempt = useCallback(
    (attempted: string | null, answer: string) => {
      const next = misses + 1;
      const isLetter = answer.length === 1;
      setMisses(next);
      if (next >= 3) {
        // Re-queue this exercise at the end and move on.
        setExercises((exs) => [...exs, exs[index]]);
        const message = isLetter
          ? `The answer was ${answer.toUpperCase()}, ${describeDots(answer)}. We'll try it again later.`
          : `The answer was ${answer}. We'll try it again later.`;
        setFeedback({ state: "wrong", message });
        speak(`Not quite. ${message}`);
        autoAdvanceTimer.current = setTimeout(advance, 3200);
      } else {
        const heard = attempted ? `That was ${isLetter ? attempted.toUpperCase() : attempted}. ` : "";
        const hint = isLetter ? ` ${answer.toUpperCase()} is ${describeDots(answer)}.` : "";
        const message = `${heard}Try again.${hint}`;
        setFeedback({ state: "wrong", message });
        speak(`Not quite. ${message}`);
      }
    },
    [misses, index, advance]
  );

  /* ----- answer checking ----- */

  const targetLetter: string | null =
    exercise && (exercise.kind === "type" || exercise.kind === "learn")
      ? exercise.letter
      : exercise?.kind === "word"
        ? exercise.word[wordPos]
        : null;

  const checkLetter = useCallback(
    (input: string) => {
      if (!exercise || feedback.state === "correct") return;
      if (exercise.kind === "type") {
        if (input === exercise.letter) {
          handleCorrect(`${exercise.letter.toUpperCase()} it is.`);
        } else {
          handleWrongAttempt(input, exercise.letter);
        }
      } else if (exercise.kind === "word") {
        const expected = exercise.word[wordPos];
        if (input === expected) {
          speakChar(expected);
          if (wordPos + 1 >= exercise.word.length) {
            handleCorrect(`You spelled ${exercise.word}.`);
          } else {
            setWordPos((p) => p + 1);
          }
        } else {
          handleWrongAttempt(input, expected);
        }
      }
    },
    [exercise, feedback.state, wordPos, handleCorrect, handleWrongAttempt]
  );

  // Hardware / keyboard-chord input.
  useBrailleInput(
    useCallback(
      (e: BrailleInput) => {
        if (finished || !exercise) return;
        if (exercise.kind !== "type" && exercise.kind !== "word") return;
        if (e.type === "char" && /[a-z]/.test(e.char)) {
          checkLetter(e.char);
        } else if (e.type === "dots") {
          const letter = maskToLetter(e.mask);
          if (letter) {
            checkLetter(letter);
          } else {
            handleWrongAttempt(null, targetLetter ?? "");
          }
        }
      },
      [finished, exercise, checkLetter, handleWrongAttempt, targetLetter]
    )
  );

  function checkOnScreenCell() {
    const letter = maskToLetter(inputMask);
    setInputMask(0);
    if (letter) {
      checkLetter(letter);
    } else if (targetLetter) {
      handleWrongAttempt(null, targetLetter);
    }
  }

  function answerChoice(choice: string, answer: string) {
    if (feedback.state === "correct") return;
    if (choice === answer) {
      handleCorrect(
        answer.length === 1
          ? `${answer.toUpperCase()} is ${describeDots(answer)}.`
          : `It says ${answer}.`
      );
    } else {
      handleWrongAttempt(choice, answer);
    }
  }

  /* ----- render ----- */

  if (finished) {
    const next = getNextLesson(lessonId);
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 px-4 py-16 text-center">
        <div aria-hidden className="text-6xl">🎉</div>
        <h1 className="text-3xl font-bold">Lesson complete!</h1>
        <p className="text-lg text-muted-foreground">
          You earned <strong>{xp} XP</strong> in “{lesson.title}”.
        </p>
        <div className="flex gap-3">
          {next && (
            <Button asChild size="lg">
              <Link href={`/lesson/${next.id}`}>
                Next: {next.title} <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
          <Button asChild size="lg" variant="outline">
            <Link href="/">Back to lessons</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!exercise) return null;

  // What the screen-reader live region announces, mirroring the audio.
  const liveText =
    feedback.state !== "none"
      ? feedback.message
      : exercise.kind === "word" && wordPos > 0
        ? `${exercise.word[wordPos - 1].toUpperCase()}. Next letter: ${exercise.word[wordPos].toUpperCase()}`
        : exercisePrompt(exercise);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-6">
      {/* Top bar: quit + progress */}
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label="Quit lesson">
          <Link href="/">
            <X aria-hidden />
          </Link>
        </Button>
        <Progress
          value={(index / exercises.length) * 100}
          aria-label={`Exercise ${index + 1} of ${exercises.length}`}
        />
        <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
          {index + 1}/{exercises.length}
        </span>
      </div>

      {/* Screen-reader live region mirrors everything spoken */}
      <p aria-live="polite" className="sr-only">
        {liveText}
      </p>

      {unit && (
        <p className="text-center text-sm font-bold text-muted-foreground">
          <span
            className="mr-1 rounded-md px-2 py-0.5 text-white"
            style={{ backgroundColor: unit.color }}
          >
            {lesson.courseId === "read" ? "Reading" : "Writing"}
          </span>
          {unit.title} · {lesson.title}
          {connStatus !== "connected" &&
            (exercise.kind === "type" || exercise.kind === "word") && (
              <span className="block text-xs">
                No keyboard connected — tap the dots on screen instead.
              </span>
            )}
        </p>
      )}

      <ExerciseView
        exercise={exercise}
        wordPos={wordPos}
        inputMask={inputMask}
        setInputMask={setInputMask}
        onCheckCell={checkOnScreenCell}
        onChoice={answerChoice}
        onContinue={advance}
        feedback={feedback}
        hardwareConnected={connStatus === "connected"}
      />

      {/* Feedback banner */}
      <div
        className={cn(
          "min-h-16 rounded-xl p-4 text-center text-lg font-medium transition-colors",
          feedback.state === "correct" && "bg-green-500/15 text-green-700 dark:text-green-400",
          feedback.state === "wrong" && "bg-red-500/15 text-red-700 dark:text-red-400",
          feedback.state === "none" && "bg-transparent"
        )}
      >
        {feedback.state !== "none" && feedback.message}
      </div>

      <div className="flex justify-center">
        <Button
          variant="ghost"
          onClick={() => speak(exercisePrompt(exercise))}
          aria-label="Repeat the instructions out loud"
        >
          <Volume2 aria-hidden /> Repeat instructions
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ExerciseView({
  exercise,
  wordPos,
  inputMask,
  setInputMask,
  onCheckCell,
  onChoice,
  onContinue,
  feedback,
  hardwareConnected,
}: {
  exercise: Exercise;
  wordPos: number;
  inputMask: DotMask;
  setInputMask: (m: DotMask) => void;
  onCheckCell: () => void;
  onChoice: (choice: string, answer: string) => void;
  onContinue: () => void;
  feedback: Feedback;
  hardwareConnected: boolean;
}) {
  switch (exercise.kind) {
    case "learn":
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">New letter</h2>
            <div className="flex items-center gap-8">
              <span className="text-7xl font-bold">{exercise.letter.toUpperCase()}</span>
              <BrailleCell
                mask={letterToMask(exercise.letter)!}
                label={`Braille for ${exercise.letter.toUpperCase()}: ${describeDots(exercise.letter)}`}
              />
            </div>
            <p className="text-lg text-muted-foreground">
              {exercise.letter.toUpperCase()} is {describeDots(exercise.letter)}
            </p>
            <Button size="lg" onClick={onContinue}>
              Got it <ArrowRight aria-hidden />
            </Button>
          </CardContent>
        </Card>
      );

    case "read":
    case "listen":
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">
              {exercise.kind === "read" ? "Which letter is this?" : "Listen: which letter is it?"}
            </h2>
            {exercise.kind === "read" ? (
              <BrailleCell mask={letterToMask(exercise.letter)!} dotSize={32} />
            ) : (
              <p className="text-lg text-muted-foreground">
                {describeDots(exercise.letter)}
              </p>
            )}
            <div className="grid w-full max-w-sm grid-cols-2 gap-3" role="group" aria-label="Answer choices">
              {exercise.choices.map((choice) => (
                <Button
                  key={choice}
                  size="lg"
                  variant="outline"
                  className="h-16 text-2xl font-bold"
                  onClick={() => onChoice(choice, exercise.letter)}
                  onFocus={() => speakChar(choice)}
                  disabled={feedback.state === "correct"}
                >
                  {choice.toUpperCase()}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      );

    case "wordRead":
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">What does this word say?</h2>
            <div
              className="flex flex-wrap justify-center gap-2"
              role="img"
              aria-label="A word written in braille. Use the answer buttons to respond."
            >
              {exercise.word.split("").map((ch, i) => (
                <BrailleCell key={i} mask={letterToMask(ch) ?? 0} dotSize={16} />
              ))}
            </div>
            <div className="grid w-full max-w-sm grid-cols-2 gap-3" role="group" aria-label="Answer choices">
              {exercise.choices.map((choice) => (
                <Button
                  key={choice}
                  size="lg"
                  variant="outline"
                  className="h-14 text-lg font-bold"
                  onClick={() => onChoice(choice, exercise.word)}
                  onFocus={() => speak(choice)}
                  disabled={feedback.state === "correct"}
                >
                  {choice}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      );

    case "type":
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">
              Type the letter{" "}
              <span className="text-3xl font-bold">{exercise.letter.toUpperCase()}</span>
            </h2>
            {hardwareConnected ? (
              <p className="text-lg text-muted-foreground">
                Press the dots on your braille keyboard.
              </p>
            ) : (
              <>
                <BrailleCell mask={inputMask} dotSize={32} onChange={setInputMask} label="Tap the dots for your answer" />
                <Button size="lg" onClick={onCheckCell} disabled={feedback.state === "correct"}>
                  Check
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      );

    case "word": {
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">Spell the word</h2>
            <div
              className="flex gap-2 text-4xl font-bold tracking-widest"
              aria-label={`Word: ${exercise.word}. ${wordPos} of ${exercise.word.length} letters typed.`}
            >
              {exercise.word.split("").map((ch, i) => (
                <span
                  key={i}
                  className={cn(
                    "flex size-14 items-center justify-center rounded-lg border-2",
                    i < wordPos
                      ? "border-green-500 bg-green-500/10 text-green-700 dark:text-green-400"
                      : i === wordPos
                        ? "border-primary"
                        : "border-border text-muted-foreground"
                  )}
                  aria-hidden
                >
                  {i < wordPos ? ch.toUpperCase() : i === wordPos ? ch.toUpperCase() : "·"}
                </span>
              ))}
            </div>
            {hardwareConnected ? (
              <p className="text-lg text-muted-foreground">
                Type each letter on your braille keyboard.
              </p>
            ) : (
              <>
                <BrailleCell mask={inputMask} dotSize={32} onChange={setInputMask} label="Tap the dots for the next letter" />
                <Button size="lg" onClick={onCheckCell} disabled={feedback.state === "correct"}>
                  Check letter
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      );
    }
  }
}
