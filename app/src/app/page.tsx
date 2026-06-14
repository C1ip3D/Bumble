"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BookOpen,
  Check,
  Dumbbell,
  Lock,
  Mic,
  Star,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BeeSide } from "@/components/mascot";
import { NatureScene } from "@/components/nature-scene";
import {
  COURSES,
  courseLessons,
  getCourse,
  type CourseId,
  type Lesson,
  type NodeType,
  type Section,
  type Unit,
} from "@/lib/lessons";
import { useProgress } from "@/lib/progress";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/utils";

const NODE_ICON: Record<NodeType, typeof Star> = {
  lesson: Star,
  practice: Dumbbell,
  story: BookOpen,
  review: Trophy,
};

const NODE_LABEL: Record<NodeType, string> = {
  lesson: "Lesson",
  practice: "Practice",
  story: "Story",
  review: "Unit review",
};

export default function HomePage() {
  const [courseId, setCourseId] = useState<CourseId>("read");
  const { completedLessons: completed } = useProgress();

  const course = getCourse(courseId);
  const lessons = courseLessons(courseId);

  function isUnlocked(lessonId: string): boolean {
    const idx = lessons.findIndex((l) => l.id === lessonId);
    if (idx === 0) return true;
    return completed.includes(lessons[idx - 1].id);
  }

  const currentLesson = lessons.find((l) => !completed.includes(l.id) && isUnlocked(l.id));

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      {/* Course switcher */}
      <div role="tablist" aria-label="Choose a course" className="mb-6 grid grid-cols-2 gap-3">
        {COURSES.map((c) => {
          const selected = c.id === courseId;
          return (
            <button
              key={c.id}
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setCourseId(c.id);
                speak(`${c.title} course. ${c.description}`);
              }}
              className={cn(
                "btn-3d rounded-2xl border-2 px-4 py-3 text-left font-extrabold transition-colors",
                selected
                  ? "border-bee-dark bg-accent text-bee-dark [--btn-shadow:var(--color-bee-dark)]"
                  : "border-border bg-card text-muted-foreground [--btn-shadow:var(--border)]"
              )}
            >
              <span aria-hidden className="block text-5xl">
                {c.id === "read" ? "⠃→A" : "A→⠃"}
              </span>
              <span className="block text-xl pt-2">{c.title}</span>
            </button>
          );
        })}
      </div>

      <p aria-live="polite" className="mb-5 text-center text-xl font-bold text-muted-foreground">
        {course.description}
      </p>

      {/* Free practice shortcut */}
      <div className="mb-6 flex justify-center">
        <Button asChild variant="outline" className="rounded-2xl font-extrabold text-2xl py-8 px-10">
          <Link href="/practice">
            <Mic aria-hidden className="size-8 mr-2" /> Free practice
          </Link>
        </Button>
      </div>

      {/* Sections → units → lesson path */}
      <nav aria-label={`${course.title} lessons`} className="flex flex-col gap-12 pb-16">
        {course.sections.map((section, si) => (
          <SectionBlock
            key={section.id}
            section={section}
            sectionNumber={si + 1}
            completed={completed}
            isUnlocked={isUnlocked}
            currentLessonId={currentLesson?.id}
          />
        ))}
      </nav>
    </div>
  );
}

function SectionBlock({
  section,
  sectionNumber,
  completed,
  isUnlocked,
  currentLessonId,
}: {
  section: Section;
  sectionNumber: number;
  completed: string[];
  isUnlocked: (id: string) => boolean;
  currentLessonId?: string;
}) {
  return (
    <section aria-labelledby={`${section.id}-title`} className="flex flex-col gap-10">
      {/* Section divider */}
      <div className="flex items-center gap-4">
        <span className="h-px flex-1 bg-border" />
        <div className="text-center">
          <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
            Section {sectionNumber} · {section.level}
          </p>
          <h2 id={`${section.id}-title`} className="text-2xl font-extrabold">
            {section.title}
          </h2>
        </div>
        <span className="h-px flex-1 bg-border" />
      </div>

      {section.units.map((unit) => (
        <UnitSection
          key={unit.id}
          unit={unit}
          completed={completed}
          isUnlocked={isUnlocked}
          currentLessonId={currentLessonId}
        />
      ))}
    </section>
  );
}

/* ----- Serpentine path layout geometry ----- */

const COL = 320; // path column width (px)
const CX = COL / 2; // center line
const AMP = 80; // horizontal lean of a node
const SLOT = 204; // vertical space per node
// A smooth repeating wave: node lean as a fraction of AMP.
const WAVE = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];

const nodeFactor = (i: number) => WAVE[i % WAVE.length];
const nodeX = (i: number) => CX + nodeFactor(i) * AMP;
const nodeY = (i: number) => i * SLOT + SLOT / 2;

/** A smooth dashed trail threading through every node center. */
function buildTrail(points: { x: number; y: number }[]): string {
  if (!points.length) return "";
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    const q = points[i - 1];
    const my = (p.y + q.y) / 2;
    d += ` C ${q.x} ${my} ${p.x} ${my} ${p.x} ${p.y}`;
  }
  return d;
}

function UnitSection({
  unit,
  completed,
  isUnlocked,
  currentLessonId,
}: {
  unit: Unit;
  completed: string[];
  isUnlocked: (id: string) => boolean;
  currentLessonId?: string;
}) {
  const { bestRapid: bestMap } = useProgress();
  const bestRapid = bestMap[unit.id] ?? 0;
  // Stable per-unit nature scene so units show different doodles.
  const sceneIndex = unit.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const rigorLabel = ["Gentle", "Steady", "Tough"][unit.rigor - 1];
  const points = unit.lessons.map((_, i) => ({ x: nodeX(i), y: nodeY(i) }));
  const height = unit.lessons.length * SLOT;

  return (
    <section aria-labelledby={`${unit.id}-title`}>
      {/* Unit banner */}
      <div
        className="mb-6 flex items-center justify-between rounded-2xl p-4 text-white shadow-md"
        style={{ backgroundColor: unit.color }}
      >
        <div>
          <h3 id={`${unit.id}-title`} className="text-3xl font-extrabold mb-1">
            {unit.title}
          </h3>
          <p className="text-lg font-semibold opacity-90">{unit.description}</p>
        </div>
        <div
          aria-label={`Difficulty: ${rigorLabel}`}
          className="flex flex-col items-center rounded-xl border-2 border-white/40 px-3 py-2"
        >
          <span aria-hidden className="text-sm font-bold">{rigorLabel}</span>
          <span aria-hidden className="flex gap-0.5">
            {[1, 2, 3].map((n) => (
              <span key={n} className={cn("size-2 rounded-full", n <= unit.rigor ? "bg-white" : "bg-white/30")} />
            ))}
          </span>
        </div>
      </div>

      {/* The path: a curved dashed trail with lesson stops weaving down it */}
      <div className="relative mx-auto" style={{ width: COL, height }}>
        {/* Curved trail that follows the serpentine of the nodes */}
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0"
          width={COL}
          height={height}
          viewBox={`0 0 ${COL} ${height}`}
          fill="none"
        >
          <path
            d={buildTrail(points)}
            stroke={`${unit.color}55`}
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray="2 16"
            className="trail-flow"
          />
        </svg>

        {/* One large nature vignette in the wide gap — also the Rapid Review game.
            Tap it for a 45-second timed challenge over everything this unit teaches. */}
        <Link
          href={`/rapid/${unit.id}`}
          aria-label={`Rapid Review for ${unit.title}. A 45 second timed challenge. ${
            bestRapid > 0 ? `Your best is ${bestRapid} correct.` : ""
          }`}
          onFocus={() => speak(`Rapid Review challenge for ${unit.title}. 45 seconds.`)}
          className="group absolute flex flex-col items-center gap-1 focus-visible:outline-none"
          style={{ left: 52, top: height / 2, transform: "translate(-50%, -50%)" }}
        >
          <NatureScene
            index={sceneIndex}
            className="size-28 drop-shadow-sm transition-transform group-hover:scale-110 group-focus-visible:scale-110"
          />
          <span
            className="-mt-1 rounded-full border-2 bg-card px-3 py-1 text-sm font-extrabold whitespace-nowrap shadow-sm"
            style={{ color: unit.color, borderColor: unit.color }}
          >
            ⚡ Rapid · 45s
          </span>
          {bestRapid > 0 && (
            <span className="text-xs font-bold text-muted-foreground">Best: {bestRapid}</span>
          )}
        </Link>

        {/* Lesson nodes, absolutely placed on the curve */}
        <ol className="contents">
          {unit.lessons.map((lesson, i) => (
            <PathNode
              key={lesson.id}
              lesson={lesson}
              x={nodeX(i)}
              y={nodeY(i)}
              unit={unit}
              done={completed.includes(lesson.id)}
              unlocked={isUnlocked(lesson.id)}
              isCurrent={lesson.id === currentLessonId}
            />
          ))}
        </ol>
      </div>
    </section>
  );
}

function PathNode({
  lesson,
  x,
  y,
  unit,
  done,
  unlocked,
  isCurrent,
}: {
  lesson: Lesson;
  x: number;
  y: number;
  unit: Unit;
  done: boolean;
  unlocked: boolean;
  isCurrent: boolean;
}) {
  const Icon = NODE_ICON[lesson.nodeType];
  const isReview = lesson.nodeType === "review";
  const radius = isReview ? 64 : 48;
  const circleBase = cn(
    "btn-3d flex items-center justify-center rounded-full text-white",
    isReview ? "size-32" : "size-24"
  );

  return (
    <li className="absolute" style={{ left: x, top: y, transform: "translate(-50%, -50%)" }}>
      {/* The bee buzzing down the trail toward the current stop */}
      {isCurrent && (
        <BeeSide className="bounce-slow absolute -top-3 left-1/2 size-20 -translate-x-1/2 -translate-y-full rotate-90 drop-shadow-sm" />
      )}
      {isCurrent && (
        <span
          aria-hidden
          className="absolute top-1/2 left-full ml-6 -translate-y-1/2 rounded-2xl border-2 border-bee-gray bg-card px-5 py-2 text-2xl font-extrabold tracking-wide whitespace-nowrap"
          style={{ color: unit.color }}
        >
          START
        </span>
      )}

      {unlocked ? (
        <Link
          href={`/lesson/${lesson.id}`}
          aria-label={`${NODE_LABEL[lesson.nodeType]}: ${lesson.title}. ${done ? "Completed — practice again." : "Start."}`}
          onFocus={() => speak(`${lesson.title}. ${done ? "Completed." : "Ready to start."}`)}
          className={cn(circleBase, "focus-visible:ring-4 focus-visible:ring-ring focus-visible:outline-none")}
          style={
            done
              ? { backgroundColor: "#ffc800", ["--btn-shadow" as string]: "#e6a800" }
              : { backgroundColor: unit.color, ["--btn-shadow" as string]: unit.colorDark }
          }
        >
          {done ? (
            <Check className="size-12" strokeWidth={4} aria-hidden />
          ) : (
            <Icon className={cn(isReview ? "size-14" : "size-11", "fill-white/20")} strokeWidth={2.5} aria-hidden />
          )}
        </Link>
      ) : (
        <div
          aria-label={`${NODE_LABEL[lesson.nodeType]}: ${lesson.title}. Locked — finish earlier lessons first.`}
          role="img"
          className={cn(circleBase, "bg-bee-gray text-bee-gray-dark [--btn-shadow:#cfcfcf]")}
        >
          <Lock className="size-10" aria-hidden />
        </div>
      )}

      <span
        aria-hidden
        className="absolute left-1/2 -translate-x-1/2 rounded-full bg-background/80 px-2 text-base font-bold whitespace-nowrap text-muted-foreground"
        style={{ top: radius + 14 }}
      >
        {lesson.title}
      </span>
    </li>
  );
}
