"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Delete, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BrailleCell } from "@/components/braille-cell";
import {
  buildExercises,
  CHOICE_DOTS,
  exercisePrompt,
  getLesson,
  getNextLesson,
  getUnitForLesson,
  MORSE_TABLE,
  type Exercise,
} from "@/lib/lessons";
import {
  describeDots,
  DIGIT_TO_LETTER,
  letterToMask,
  maskToLetter,
  type DotMask,
} from "@/lib/braille";
import { completeLesson } from "@/lib/progress";
import { speak, speakChar } from "@/lib/speech";
import { useBrailleInput, useConnection } from "@/lib/connection/provider";
import type { BrailleInput } from "@/lib/connection/types";
import { cn } from "@/lib/utils";

// Bitmasks for the four MCQ-answer dots: dot 1 → choice 0, dot 2 → 1, dot 4 → 2, dot 5 → 3
const CHOICE_DOT_MASKS = CHOICE_DOTS.map((d) => 1 << (d - 1));

/**
 * The BumbleBoard operates in one of two modes depending on the current exercise:
 *  - "mcq"  — a single dot press (1/2/4/5) immediately selects the matching choice
 *  - "type" — dots are chorded together; release confirms the full braille letter
 */
type BoardMode = "mcq" | "type";

const XP_PER_CORRECT = 10;

type Feedback =
  | { state: "none" }
  | { state: "correct"; message: string }
  | { state: "wrong"; message: string };

export function LessonPlayer({ lessonId }: { lessonId: string }) {
  const lesson = getLesson(lessonId)!;
  const unit = getUnitForLesson(lessonId);

  const [exercises, setExercises] = useState<Exercise[]>(() => {
    const exs = buildExercises(lesson);
    // Match exercises require vision (clicking braille cells); skip for read course.
    return lesson.courseId === "read"
      ? exs.filter((e) => e.kind !== "match")
      : exs;
  });
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>({ state: "none" });
  const [xp, setXp] = useState(0);
  const [misses, setMisses] = useState(0);
  const correctRef = useRef(0);
  const wrongRef = useRef(0);
  const [wordPos, setWordPos] = useState(0);
  const [inputMask, setInputMask] = useState<DotMask>(0);
  const [finished, setFinished] = useState(false);
  const [reward, setReward] = useState({ honey: 0, accuracy: 1 });

  const exercise = exercises[index];
  const { status: connStatus, sendCommand } = useConnection();

  // The read course requires a physical keyboard — gate until one is connected.
  const isGated = lesson.courseId === "read" && connStatus !== "connected";

  // Which BumbleBoard mode the current exercise uses.
  const boardMode: BoardMode | null = !exercise
    ? null
    : exercise.kind === "read" ||
        exercise.kind === "listen" ||
        exercise.kind === "wordRead" ||
        exercise.kind === "symbolRead" ||
        exercise.kind === "morseRead"
      ? "mcq"
      : exercise.kind === "type" ||
          exercise.kind === "word" ||
          exercise.kind === "numberType" ||
          exercise.kind === "morseType"
        ? "type"
        : null;

  // Speak the gate message when waiting for keyboard connection.
  useEffect(() => {
    if (!isGated) return;
    speak("Please connect your BumbleBoard to begin this lesson.");
  }, [isGated]);

  // Auto-switch BumbleBoard mode whenever the exercise type changes.
  useEffect(() => {
    if (!boardMode || connStatus !== "connected") return;
    if (boardMode === "mcq") {
      sendCommand(0x11);
    } else if (lesson.courseId === "morse") {
      sendCommand(0x12);
    } else {
      sendCommand(0x10);
    }
  }, [boardMode, lesson.courseId, connStatus, sendCommand]);

  // Speak each new exercise's prompt.
  useEffect(() => {
    if (finished || !exercise || isGated) return;
    speak(exercisePrompt(exercise));
  }, [finished, exercise, isGated]);

  const advance = useCallback(() => {
    setFeedback({ state: "none" });
    setMisses(0);
    setWordPos(0);
    setInputMask(0);
    if (index + 1 >= exercises.length) {
      setFinished(true);
      const earned = xp;
      const correct = correctRef.current;
      const wrong = wrongRef.current;
      const total = correct + wrong;
      const accuracy = total ? correct / total : 1;
      const honey = Math.max(
        3,
        Math.round(accuracy * 25) + (wrong === 0 ? 10 : 0),
      );
      setReward({ honey, accuracy });
      completeLesson(lessonId, earned, honey);
      speak(
        `Lesson complete! You earned ${earned} experience points and ${honey} honey, with ${Math.round(
          accuracy * 100,
        )} percent accuracy. Great work!`,
        { interrupt: true },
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
      correctRef.current += 1;
      const message = detail ?? "Correct!";
      setFeedback({ state: "correct", message });
      speak(`Correct! ${detail ?? ""}`);
      sendCommand(0x01);
      autoAdvanceTimer.current = setTimeout(advance, 1600);
    },
    [advance, sendCommand],
  );

  // Core miss handling: count strikes, re-queue after 3, speak + show feedback.
  const registerMiss = useCallback(
    (retryMessage: string, finalMessage: string) => {
      const next = misses + 1;
      setMisses(next);
      wrongRef.current += 1;
      sendCommand(0x02);
      if (next >= 3) {
        setExercises((exs) => [...exs, exs[index]]);
        setFeedback({ state: "wrong", message: finalMessage });
        speak(`Not quite. ${finalMessage}`);
        autoAdvanceTimer.current = setTimeout(advance, 3200);
      } else {
        setFeedback({ state: "wrong", message: retryMessage });
        speak(`Not quite. ${retryMessage}`);
      }
    },
    [misses, index, advance, sendCommand],
  );

  const handleWrongAttempt = useCallback(
    (attempted: string | null, answer: string) => {
      const isLetter = answer.length === 1 && /[a-z]/.test(answer);
      const heard = attempted
        ? `That was ${isLetter ? attempted.toUpperCase() : attempted}. `
        : "";
      const hint = isLetter
        ? ` ${answer.toUpperCase()} is ${describeDots(answer)}.`
        : "";
      const finalMessage = isLetter
        ? `The answer was ${answer.toUpperCase()}, ${describeDots(answer)}. We'll try it again later.`
        : `The answer was ${answer}. We'll try it again later.`;
      registerMiss(`${heard}Try again.${hint}`, finalMessage);
    },
    [registerMiss],
  );

  /* ----- answer checking ----- */

  const targetLetter: string | null =
    exercise &&
    (exercise.kind === "type" || exercise.kind === "learn" ||
     exercise.kind === "morseType" || exercise.kind === "morseLearn")
      ? exercise.letter
      : exercise?.kind === "numberType"
        ? DIGIT_TO_LETTER[exercise.value]
        : exercise?.kind === "word"
          ? exercise.word[wordPos]
          : null;

  const checkLetter = useCallback(
    (input: string) => {
      if (!exercise || feedback.state === "correct") return;
      if (exercise.kind === "type") {
        if (input === exercise.letter)
          handleCorrect(`${exercise.letter.toUpperCase()} it is.`);
        else handleWrongAttempt(input, exercise.letter);
      } else if (exercise.kind === "numberType") {
        const expected = DIGIT_TO_LETTER[exercise.value];
        if (input === expected) handleCorrect(`That's ${exercise.value}.`);
        else handleWrongAttempt(input, exercise.value);
      } else if (exercise.kind === "word") {
        const expected = exercise.word[wordPos];
        if (input === expected) {
          speakChar(expected);
          if (wordPos + 1 >= exercise.word.length)
            handleCorrect(`You spelled ${exercise.word}.`);
          else setWordPos((p) => p + 1);
        } else {
          handleWrongAttempt(input, expected);
        }
      } else if (exercise.kind === "morseType") {
        const pattern = MORSE_TABLE[exercise.letter] ?? "";
        if (input === exercise.letter)
          handleCorrect(`${exercise.letter.toUpperCase()} — ${pattern}.`);
        else handleWrongAttempt(input, exercise.letter);
      }
    },
    [exercise, feedback.state, wordPos, handleCorrect, handleWrongAttempt],
  );

  // BumbleBoard input — useBrailleInput updates its ref every render, so
  // answerChoice / answerSymbol are always the latest closures (no useCallback needed).
  useBrailleInput((e: BrailleInput) => {
    if (finished || !exercise || !boardMode) return;

    if (boardMode === "mcq") {
      // MCQ mode: a single dot press (1/2/4/5) picks the matching choice immediately.
      if (e.type !== "dots") return;
      const choiceIdx = CHOICE_DOT_MASKS.indexOf(e.mask);
      if (choiceIdx === -1) return;
      if (exercise.kind === "symbolRead") {
        if (choiceIdx < exercise.choices.length)
          answerSymbol(exercise.choices[choiceIdx], exercise);
      } else if (exercise.kind === "read" || exercise.kind === "listen") {
        if (choiceIdx < exercise.choices.length)
          answerChoice(exercise.choices[choiceIdx], exercise.letter);
      } else if (exercise.kind === "wordRead") {
        if (choiceIdx < exercise.choices.length)
          answerChoice(exercise.choices[choiceIdx], exercise.word);
      }
      return;
    }

    if (boardMode === "type") {
      if (e.type === "dots") {
        const letter = maskToLetter(e.mask);
        if (letter) checkLetter(letter);
        else handleWrongAttempt(null, targetLetter ?? "");
      } else if (e.type === "char" && /^[a-z]$/.test(e.char)) {
        // Morse mode: firmware decoded the pattern to ASCII
        if (exercise.kind === "morseType") checkLetter(e.char);
      }
    }
  });

  function checkOnScreenCell() {
    const letter = maskToLetter(inputMask);
    setInputMask(0);
    if (letter) checkLetter(letter);
    else if (targetLetter) handleWrongAttempt(null, targetLetter);
  }

  function answerChoice(choice: string, answer: string) {
    if (feedback.state === "correct") return;
    if (choice === answer) {
      handleCorrect(
        answer.length === 1 && /[a-z]/.test(answer)
          ? `${answer.toUpperCase()} is ${describeDots(answer)}.`
          : `It says ${answer}.`,
      );
    } else {
      handleWrongAttempt(choice, answer);
    }
  }

  function answerSymbol(
    choice: string,
    ex: Extract<Exercise, { kind: "symbolRead" }>,
  ) {
    if (feedback.state === "correct") return;
    if (choice === ex.label) handleCorrect(`It is ${ex.spoken}.`);
    else handleWrongAttempt(choice, ex.label);
  }

  /* ----- render ----- */

  if (isGated) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-8 px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">BumbleBoard Required</h1>
        <p className="text-muted-foreground max-w-sm">
          {connStatus === "connecting"
            ? "Connecting to your BumbleBoard…"
            : "This course uses your BumbleBoard to answer questions. Connect your BumbleBoard using the button in the top bar, then return here."}
        </p>
        <Button asChild variant="outline" size="lg">
          <Link href="/">Back to lessons</Link>
        </Button>
      </div>
    );
  }

  if (finished) {
    const next = getNextLesson(lessonId);
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 px-4 py-16 text-center">
        <div aria-hidden className="text-6xl">
          🎉
        </div>
        <h1 className="text-3xl font-bold">Lesson complete!</h1>
        <p className="text-lg text-muted-foreground">
          “{lesson.title}” — nice work!
        </p>
        <div
          className="flex flex-wrap justify-center gap-3"
          role="group"
          aria-label="Rewards earned"
        >
          <span className="rounded-2xl border-2 border-border bg-card px-5 py-3 text-xl font-extrabold">
            ⭐ {xp} XP
          </span>
          <span className="rounded-2xl border-2 border-border bg-card px-5 py-3 text-xl font-extrabold text-honey">
            🍯 +{reward.honey} Honey
          </span>
          <span className="rounded-2xl border-2 border-border bg-card px-5 py-3 text-xl font-extrabold text-green-600">
            🎯 {Math.round(reward.accuracy * 100)}%
          </span>
        </div>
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
            {lesson.courseId === "read" ? "Reading" : lesson.courseId === "morse" ? "Morse" : "Writing"}
          </span>
          {unit.title} · {lesson.title}
          {/* BumbleBoard mode badge */}
          {connStatus === "connected" && boardMode && (
            <span
              className={cn(
                "ml-2 rounded-full px-2 py-0.5 text-xs font-semibold",
                boardMode === "mcq"
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                  : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
              )}
              aria-label={
                boardMode === "mcq"
                  ? "MCQ mode — press dot 1, 2, 4, or 5"
                  : "Typing mode — chord dots together"
              }
            >
              {boardMode === "mcq" ? "MCQ" : "Typing"}
            </span>
          )}
          {connStatus !== "connected" && boardMode === "type" && (
            <span className="block text-xs">
              No BumbleBoard connected — tap the dots on screen instead.
            </span>
          )}
        </p>
      )}

      <ExerciseView
        key={index}
        exercise={exercise}
        wordPos={wordPos}
        inputMask={inputMask}
        setInputMask={setInputMask}
        onCheckCell={checkOnScreenCell}
        onChoice={answerChoice}
        onSymbol={answerSymbol}
        onCorrect={handleCorrect}
        onWrong={handleWrongAttempt}
        onContinue={advance}
        feedback={feedback}
        hardwareConnected={connStatus === "connected"}
        isReadCourse={lesson.courseId === "read"}
      />

      {/* Feedback banner */}
      <div
        className={cn(
          "min-h-16 rounded-xl p-4 text-center text-lg font-medium transition-colors",
          feedback.state === "correct" &&
            "bg-green-500/15 text-green-700 dark:text-green-400",
          feedback.state === "wrong" &&
            "bg-red-500/15 text-red-700 dark:text-red-400",
          feedback.state === "none" && "bg-transparent",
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
/* A braille word/phrase, rendered cell by cell (spaces leave a gap).   */

function BrailleText({
  text,
  dotSize = 14,
}: {
  text: string;
  dotSize?: number;
}) {
  const words = text.split(" ");
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-4"
      role="img"
      aria-label="Text written in braille"
    >
      {words.map((word, wi) => (
        <div key={wi} className="flex gap-1.5">
          {word.split("").map((ch, ci) => (
            <BrailleCell
              key={ci}
              mask={letterToMask(ch) ?? 0}
              dotSize={dotSize}
            />
          ))}
        </div>
      ))}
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
  onSymbol,
  onCorrect,
  onWrong,
  onContinue,
  feedback,
  hardwareConnected,
  isReadCourse,
}: {
  exercise: Exercise;
  wordPos: number;
  inputMask: DotMask;
  setInputMask: (m: DotMask) => void;
  onCheckCell: () => void;
  onChoice: (choice: string, answer: string) => void;
  onSymbol: (
    choice: string,
    ex: Extract<Exercise, { kind: "symbolRead" }>,
  ) => void;
  onCorrect: (detail?: string) => void;
  onWrong: (attempted: string | null, answer: string) => void;
  onContinue: () => void;
  feedback: Feedback;
  hardwareConnected: boolean;
  isReadCourse: boolean;
}) {
  const locked = feedback.state === "correct";

  switch (exercise.kind) {
    case "learn":
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">New letter</h2>
            <span
              className="text-7xl font-bold"
              aria-label={`Letter ${exercise.letter.toUpperCase()}`}
            >
              {exercise.letter.toUpperCase()}
            </span>
            <p className="text-lg text-muted-foreground">
              {exercise.letter.toUpperCase()} is {describeDots(exercise.letter)}
            </p>
            {isReadCourse ? (
              <CountdownDismiss onContinue={onContinue} />
            ) : (
              <Button size="lg" onClick={onContinue}>
                Got it <ArrowRight aria-hidden />
              </Button>
            )}
          </CardContent>
        </Card>
      );

    case "read":
    case "listen":
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">
              {exercise.kind === "read"
                ? "Which letter is this?"
                : "Listen: which letter is it?"}
            </h2>
            {/* No visual braille diagram — narration describes the dots. */}
            <Button
              variant="outline"
              size="lg"
              className="h-16 px-6"
              onClick={() => speak(exercisePrompt(exercise))}
              aria-label="Hear the question again"
            >
              <Volume2 aria-hidden className="size-7" /> Hear again
            </Button>
            <ChoiceGrid
              choices={exercise.choices}
              onPick={(c) => onChoice(c, exercise.letter)}
              onFocusSpeak={(c) => speakChar(c)}
              locked={locked}
              big
              showDotLabels
            />
          </CardContent>
        </Card>
      );

    case "wordRead":
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">What does this word say?</h2>
            {/* No visual braille word — narration describes each cell. */}
            <Button
              variant="outline"
              size="lg"
              className="h-16 px-6"
              onClick={() => speak(exercisePrompt(exercise))}
              aria-label="Hear the word's dots again"
            >
              <Volume2 aria-hidden className="size-7" /> Hear again
            </Button>
            <ChoiceGrid
              choices={exercise.choices}
              onPick={(c) => onChoice(c, exercise.word)}
              onFocusSpeak={(c) => speak(c)}
              locked={locked}
              showDotLabels
            />
          </CardContent>
        </Card>
      );

    case "symbolRead":
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">What is shown in braille?</h2>
            {/* No visual braille diagram — narration describes the dots. */}
            <Button
              variant="outline"
              size="lg"
              className="h-16 px-6"
              onClick={() => speak(exercisePrompt(exercise))}
              aria-label="Hear the dots again"
            >
              <Volume2 aria-hidden className="size-7" /> Hear again
            </Button>
            <ChoiceGrid
              choices={exercise.choices}
              onPick={(c) => onSymbol(c, exercise)}
              onFocusSpeak={(c) => speak(c)}
              locked={locked}
              showDotLabels
            />
          </CardContent>
        </Card>
      );

    case "wordBuild":
      return (
        <WordBuildExercise
          word={exercise.word}
          bank={exercise.bank}
          onCorrect={onCorrect}
          onWrong={onWrong}
          locked={locked}
        />
      );

    case "sentenceBuild":
      return (
        <SentenceBuildExercise
          sentence={exercise.sentence}
          bank={exercise.bank}
          onCorrect={onCorrect}
          onWrong={onWrong}
          locked={locked}
        />
      );

    case "match":
      return (
        <MatchExercise
          pairs={exercise.pairs}
          onSolved={onCorrect}
          locked={locked}
        />
      );

    case "type":
    case "numberType": {
      const isNumber = exercise.kind === "numberType";
      const target = isNumber ? exercise.value : exercise.letter.toUpperCase();
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">
              Type the {isNumber ? "number" : "letter"}{" "}
              <span className="text-3xl font-bold">{target}</span>
            </h2>
            {isNumber && (
              <p className="text-sm text-muted-foreground">
                Numbers use the same dots as A–J ({exercise.value} →{" "}
                {DIGIT_TO_LETTER[exercise.value].toUpperCase()}).
              </p>
            )}
            {hardwareConnected ? (
              <p className="text-lg text-muted-foreground">
                Hold the dots on your BumbleBoard, then press Enter.
              </p>
            ) : (
              <>
                <BrailleCell
                  mask={inputMask}
                  dotSize={32}
                  onChange={setInputMask}
                  label="Tap the dots for your answer"
                />
                <Button size="lg" onClick={onCheckCell} disabled={locked}>
                  Check
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      );
    }

    case "word":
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
                        : "border-border text-muted-foreground",
                  )}
                  aria-hidden
                >
                  {i <= wordPos ? ch.toUpperCase() : "·"}
                </span>
              ))}
            </div>
            {hardwareConnected ? (
              <p className="text-lg text-muted-foreground">
                Hold the dots for each letter, then press Enter.
              </p>
            ) : (
              <>
                <BrailleCell
                  mask={inputMask}
                  dotSize={32}
                  onChange={setInputMask}
                  label="Tap the dots for the next letter"
                />
                <Button size="lg" onClick={onCheckCell} disabled={locked}>
                  Check letter
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      );

    case "morseLearn": {
      const pattern = MORSE_TABLE[exercise.letter] ?? "";
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">New letter</h2>
            <span className="text-7xl font-bold" aria-label={`Letter ${exercise.letter.toUpperCase()}`}>
              {exercise.letter.toUpperCase()}
            </span>
            <MorsePattern pattern={pattern} />
            <p className="font-mono text-2xl text-muted-foreground" aria-hidden>{pattern}</p>
            <p className="text-lg text-muted-foreground">
              {pattern.split("").map((c) => (c === "." ? "dit" : "dah")).join(" ")}
            </p>
            <CountdownDismiss onContinue={onContinue} />
          </CardContent>
        </Card>
      );
    }

    case "morseType": {
      const pattern = MORSE_TABLE[exercise.letter] ?? "";
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">
              Tap morse for{" "}
              <span className="text-3xl font-bold">{exercise.letter.toUpperCase()}</span>
            </h2>
            <MorsePattern pattern={pattern} />
            <p className="font-mono text-xl text-muted-foreground" aria-hidden>{pattern}</p>
            {hardwareConnected ? (
              <p className="text-lg text-muted-foreground">
                Press dot 1: short = dit (·), long = dah (−). Wait 0.7 s to confirm.
              </p>
            ) : (
              <SoftMorseInput
                expected={exercise.letter}
                onCorrect={onCorrect}
                onWrong={onWrong}
                locked={locked}
              />
            )}
          </CardContent>
        </Card>
      );
    }

    case "morseRead": {
      const pattern = MORSE_TABLE[exercise.letter] ?? "";
      return (
        <Card>
          <CardContent className="flex flex-col items-center gap-6 p-8">
            <h2 className="text-xl font-semibold">Which letter is this?</h2>
            <MorsePattern pattern={pattern} />
            <p className="font-mono text-2xl text-muted-foreground" aria-hidden>{pattern}</p>
            <Button
              variant="outline"
              size="lg"
              className="h-16 px-6"
              onClick={() => speak(exercisePrompt(exercise))}
              aria-label="Hear the morse pattern again"
            >
              <Volume2 aria-hidden className="size-7" /> Hear again
            </Button>
            <ChoiceGrid
              choices={exercise.choices}
              onPick={(c) => onChoice(c, exercise.letter)}
              onFocusSpeak={(c) => speakChar(c)}
              locked={locked}
              big
              showDotLabels
            />
          </CardContent>
        </Card>
      );
    }
  }
}

/* ------------------------------------------------------------------ */
/* Morse helpers                                                        */

function CountdownDismiss({ onContinue }: { onContinue: () => void }) {
  const [secs, setSecs] = useState(5);

  useEffect(() => {
    if (secs <= 0) { onContinue(); return; }
    const t = setTimeout(() => setSecs((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secs, onContinue]);

  return (
    <p className="text-sm text-muted-foreground">Continuing in {secs}…</p>
  );
}

function MorsePattern({ pattern }: { pattern: string }) {
  return (
    <div className="flex items-center justify-center gap-2" aria-hidden>
      {pattern.split("").map((c, i) =>
        c === "." ? (
          <div key={i} className="size-4 rounded-full bg-foreground" />
        ) : (
          <div key={i} className="h-4 w-10 rounded-full bg-foreground" />
        ),
      )}
    </div>
  );
}

function SoftMorseInput({
  expected,
  onCorrect,
  onWrong,
  locked,
}: {
  expected: string;
  onCorrect: (detail?: string) => void;
  onWrong: (attempted: string | null, answer: string) => void;
  locked: boolean;
}) {
  const [pattern, setPattern] = useState("");

  function submit() {
    const decoded =
      Object.entries(MORSE_TABLE).find(([, p]) => p === pattern)?.[0] ?? null;
    if (decoded === expected) {
      onCorrect(`${expected.toUpperCase()} — ${MORSE_TABLE[expected] ?? ""}.`);
    } else {
      onWrong(decoded, expected);
      setPattern("");
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="flex min-h-10 items-center gap-2 rounded-xl border-2 border-border px-6 py-2"
        aria-label={`Current pattern: ${pattern || "empty"}`}
      >
        {pattern ? (
          pattern.split("").map((c, i) =>
            c === "." ? (
              <div key={i} className="size-3 rounded-full bg-foreground" />
            ) : (
              <div key={i} className="h-3 w-8 rounded-full bg-foreground" />
            ),
          )
        ) : (
          <span className="text-sm text-muted-foreground">Tap dit or dah…</span>
        )}
      </div>
      <div className="flex gap-3">
        <Button
          variant="outline"
          size="lg"
          onClick={() => setPattern((p) => p + ".")}
          disabled={locked || pattern.length >= 7}
        >
          · dit
        </Button>
        <Button
          variant="outline"
          size="lg"
          onClick={() => setPattern((p) => p + "-")}
          disabled={locked || pattern.length >= 7}
        >
          − dah
        </Button>
      </div>
      <div className="flex gap-3">
        <Button
          variant="outline"
          onClick={() => setPattern("")}
          disabled={locked || !pattern}
        >
          Clear
        </Button>
        <Button size="lg" onClick={submit} disabled={locked || !pattern}>
          Submit
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                          */

function ChoiceGrid({
  choices,
  onPick,
  onFocusSpeak,
  locked,
  big = false,
  showDotLabels = false,
}: {
  choices: string[];
  onPick: (choice: string) => void;
  onFocusSpeak: (choice: string) => void;
  locked: boolean;
  big?: boolean;
  showDotLabels?: boolean;
}) {
  return (
    <div
      className="grid w-full max-w-sm grid-cols-2 gap-3"
      role="group"
      aria-label="Answer choices"
    >
      {choices.map((choice, i) => (
        <Button
          key={choice}
          size="lg"
          variant="outline"
          className={cn(
            "flex-col gap-0.5 font-bold",
            big ? "h-20 text-2xl" : "h-16 text-lg",
            showDotLabels && "pt-1",
          )}
          onClick={() => onPick(choice)}
          onFocus={() => onFocusSpeak(choice)}
          disabled={locked}
          aria-label={
            showDotLabels ? `Dot ${CHOICE_DOTS[i]}: ${choice}` : undefined
          }
        >
          {showDotLabels && (
            <span className="text-xs font-normal text-muted-foreground leading-none">
              dot {CHOICE_DOTS[i]}
            </span>
          )}
          <span>
            {choice.length === 1 && /[a-z]/.test(choice)
              ? choice.toUpperCase()
              : choice}
          </span>
        </Button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Word builder — assemble an English word from letter tiles            */

function WordBuildExercise({
  word,
  bank,
  onCorrect,
  onWrong,
  locked,
}: {
  word: string;
  bank: string[];
  onCorrect: (detail?: string) => void;
  onWrong: (attempted: string | null, answer: string) => void;
  locked: boolean;
}) {
  const [used, setUsed] = useState<number[]>([]); // bank indices, in order
  const built = used.map((i) => bank[i]).join("");

  function tap(i: number) {
    if (locked || used.includes(i)) return;
    speakChar(bank[i]);
    setUsed((u) => [...u, i]);
  }
  function undo(pos: number) {
    if (locked) return;
    setUsed((u) => u.filter((_, p) => p !== pos));
  }
  function check() {
    if (built === word) onCorrect(`You spelled ${word}.`);
    else onWrong(built || null, word);
  }

  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-6 p-8">
        <h2 className="text-xl font-semibold">Build the word</h2>
        <BrailleText text={word} dotSize={16} />

        {/* Assembled answer */}
        <div
          className="flex min-h-14 w-full flex-wrap items-center justify-center gap-2 border-b-2 border-border pb-2"
          aria-label={`Your answer so far: ${built || "empty"}`}
        >
          {used.length === 0 && (
            <span className="text-muted-foreground">Tap letters below…</span>
          )}
          {used.map((i, pos) => (
            <button
              key={pos}
              onClick={() => undo(pos)}
              disabled={locked}
              className="btn-3d rounded-xl border-2 border-border bg-card px-4 py-2 text-2xl font-bold [--btn-shadow:var(--border)]"
              aria-label={`Remove ${bank[i].toUpperCase()}`}
            >
              {bank[i].toUpperCase()}
            </button>
          ))}
        </div>

        {/* Letter bank */}
        <div
          className="flex flex-wrap justify-center gap-2"
          role="group"
          aria-label="Letter tiles"
        >
          {bank.map((letter, i) => (
            <button
              key={i}
              onClick={() => tap(i)}
              disabled={locked || used.includes(i)}
              className={cn(
                "btn-3d rounded-xl border-2 px-4 py-2 text-2xl font-bold transition-opacity [--btn-shadow:var(--border)]",
                used.includes(i) ? "opacity-30" : "border-border bg-card",
              )}
              aria-label={`Letter ${letter.toUpperCase()}`}
            >
              {letter.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => setUsed((u) => u.slice(0, -1))}
            disabled={locked || !used.length}
            aria-label="Backspace"
          >
            <Delete aria-hidden />
          </Button>
          <Button
            size="lg"
            onClick={check}
            disabled={locked || used.length !== word.length}
          >
            Check
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Sentence builder — order words from a word bank                      */

function SentenceBuildExercise({
  sentence,
  bank,
  onCorrect,
  onWrong,
  locked,
}: {
  sentence: string;
  bank: string[];
  onCorrect: (detail?: string) => void;
  onWrong: (attempted: string | null, answer: string) => void;
  locked: boolean;
}) {
  const target = sentence.split(" ");
  const [used, setUsed] = useState<number[]>([]);
  const built = used.map((i) => bank[i]).join(" ");

  function tap(i: number) {
    if (locked || used.includes(i)) return;
    speak(bank[i]);
    setUsed((u) => [...u, i]);
  }
  function undo(pos: number) {
    if (locked) return;
    setUsed((u) => u.filter((_, p) => p !== pos));
  }
  function check() {
    if (built === sentence) onCorrect(`Yes — "${sentence}".`);
    else onWrong(built || null, sentence);
  }

  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-6 p-8">
        <h2 className="text-xl font-semibold">
          Read it, then build the sentence
        </h2>
        <BrailleText text={sentence} dotSize={13} />

        {/* Assembled sentence */}
        <div
          className="flex min-h-14 w-full flex-wrap items-center justify-center gap-2 border-b-2 border-border pb-2"
          aria-label={`Your sentence so far: ${built || "empty"}`}
        >
          {used.length === 0 && (
            <span className="text-muted-foreground">Tap words below…</span>
          )}
          {used.map((i, pos) => (
            <button
              key={pos}
              onClick={() => undo(pos)}
              disabled={locked}
              className="btn-3d rounded-xl border-2 border-border bg-card px-4 py-2 text-lg font-bold [--btn-shadow:var(--border)]"
              aria-label={`Remove ${bank[i]}`}
            >
              {bank[i]}
            </button>
          ))}
        </div>

        {/* Word bank */}
        <div
          className="flex flex-wrap justify-center gap-2"
          role="group"
          aria-label="Word tiles"
        >
          {bank.map((word, i) => (
            <button
              key={i}
              onClick={() => tap(i)}
              disabled={locked || used.includes(i)}
              className={cn(
                "btn-3d rounded-xl border-2 px-4 py-2 text-lg font-bold transition-opacity [--btn-shadow:var(--border)]",
                used.includes(i) ? "opacity-30" : "border-border bg-card",
              )}
            >
              {word}
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => setUsed((u) => u.slice(0, -1))}
            disabled={locked || !used.length}
            aria-label="Backspace"
          >
            <Delete aria-hidden />
          </Button>
          <Button
            size="lg"
            onClick={check}
            disabled={locked || used.length !== target.length}
          >
            Check
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Matching — pair braille cells with their letters                     */

function MatchExercise({
  pairs,
  onSolved,
  locked,
}: {
  pairs: string[];
  onSolved: (detail?: string) => void;
  locked: boolean;
}) {
  // Two shuffled columns of the same letters: cells (left) and letters (right).
  const [cells] = useState(() => shuffleLocal(pairs));
  const [letters] = useState(() => shuffleLocal(pairs));
  const [matched, setMatched] = useState<string[]>([]);
  const [pick, setPick] = useState<{
    side: "cell" | "letter";
    letter: string;
  } | null>(null);
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);

  function select(side: "cell" | "letter", letter: string) {
    if (locked || matched.includes(letter)) return;
    if (side === "cell") speak(describeDots(letter));
    else speakChar(letter);

    if (!pick) {
      setPick({ side, letter });
      return;
    }
    if (pick.side === side) {
      setPick({ side, letter });
      return;
    }
    // Opposite sides chosen — check.
    if (pick.letter === letter) {
      const next = [...matched, letter];
      setMatched(next);
      setPick(null);
      speak("Match!");
      if (next.length === pairs.length) {
        setTimeout(() => onSolved("All matched!"), 400);
      }
    } else {
      setWrongFlash(letter);
      speak("Not a match. Try again.");
      setTimeout(() => setWrongFlash(null), 600);
      setPick(null);
    }
  }

  const cellBtn = (letter: string, side: "cell" | "letter") => {
    const isMatched = matched.includes(letter);
    const isPicked = pick?.side === side && pick.letter === letter;
    const isWrong = wrongFlash === letter && pick === null;
    return (
      <button
        key={`${side}-${letter}`}
        onClick={() => select(side, letter)}
        disabled={locked || isMatched}
        className={cn(
          "btn-3d flex items-center justify-center rounded-2xl border-2 p-3 transition-colors [--btn-shadow:var(--border)]",
          isMatched && "border-green-500 bg-green-500/10 opacity-60",
          isPicked && "border-primary bg-accent",
          isWrong && "border-red-500 bg-red-500/10",
          !isMatched && !isPicked && !isWrong && "border-border bg-card",
        )}
        aria-label={
          side === "cell"
            ? `Braille cell, ${describeDots(letter)}`
            : `Letter ${letter.toUpperCase()}`
        }
        aria-pressed={isPicked}
      >
        {side === "cell" ? (
          <BrailleCell
            mask={letterToMask(letter)!}
            dotSize={16}
            className="border-0 bg-transparent p-0"
          />
        ) : (
          <span className="text-3xl font-bold">{letter.toUpperCase()}</span>
        )}
      </button>
    );
  };

  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-6 p-8">
        <h2 className="text-xl font-semibold">Match the pairs</h2>
        <div className="grid w-full max-w-md grid-cols-2 gap-6">
          <div
            className="flex flex-col gap-3"
            role="group"
            aria-label="Braille cells"
          >
            {cells.map((l) => cellBtn(l, "cell"))}
          </div>
          <div
            className="flex flex-col gap-3"
            role="group"
            aria-label="Letters"
          >
            {letters.map((l) => cellBtn(l, "letter"))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function shuffleLocal<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
