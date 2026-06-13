"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BookOpen,
  Check,
  Flower2,
  Leaf,
  Lock,
  Mic,
  PenLine,
  Sprout,
  Star,
  TreePine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/mascot";
import {
  COURSES,
  courseLessons,
  getCourse,
  type CourseId,
  type Unit,
} from "@/lib/lessons";
import { useProgress } from "@/lib/progress";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/utils";

/** Horizontal snake offsets for the island path, cycled per lesson. */
const PATH_OFFSETS = [0, -72, 0, 72];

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

  const currentLesson = lessons.find(
    (l) => !completed.includes(l.id) && isUnlocked(l.id)
  );

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      {/* Course switcher */}
      <div
        role="tablist"
        aria-label="Choose a course"
        className="mb-6 grid grid-cols-2 gap-3"
      >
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
                  ? "border-duo-green-dark bg-accent text-duo-green-dark [--btn-shadow:#a8d878]"
                  : "border-border bg-white text-muted-foreground [--btn-shadow:var(--border)]"
              )}
            >
              <span aria-hidden className="block text-2xl">
                {c.id === "read" ? "⠃→A" : "A→⠃"}
              </span>
              <span className="block text-sm">{c.title}</span>
            </button>
          );
        })}
      </div>

      <p
        aria-live="polite"
        className="mb-5 text-center text-sm font-bold text-muted-foreground"
      >
        {course.description}
      </p>

      {/* Free practice shortcut */}
      <div className="mb-6 flex justify-center">
        <Button asChild variant="outline" className="rounded-2xl font-extrabold">
          <Link href="/practice">
            <Mic aria-hidden /> Free practice
          </Link>
        </Button>
      </div>

      {/* Units with island paths */}
      <nav aria-label={`${course.title} lessons`} className="flex flex-col gap-10 pb-16">
        {course.units.map((unit, unitIdx) => (
          <UnitSection
            key={unit.id}
            unit={unit}
            unitNumber={unitIdx + 1}
            courseId={course.id}
            completed={completed}
            isUnlocked={isUnlocked}
            currentLessonId={currentLesson?.id}
          />
        ))}
      </nav>
    </div>
  );
}

/** Decorative greenery scattered along the path, opposite each island. */
const DECOR = [Leaf, Flower2, Sprout, TreePine];

function UnitSection({
  unit,
  unitNumber,
  courseId,
  completed,
  isUnlocked,
  currentLessonId,
}: {
  unit: Unit;
  unitNumber: number;
  courseId: "read" | "write";
  completed: string[];
  isUnlocked: (id: string) => boolean;
  currentLessonId?: string;
}) {
  const CourseIcon = courseId === "read" ? BookOpen : PenLine;
  return (
    <section aria-labelledby={`${unit.id}-title`}>
      {/* Unit banner */}
      <div
        className="mb-8 flex items-center justify-between rounded-2xl p-4 text-white shadow-md"
        style={{ backgroundColor: unit.color }}
      >
        <div>
          <h2 id={`${unit.id}-title`} className="text-xl font-extrabold">
            Unit {unitNumber} · {courseId === "read" ? "Reading" : "Writing"}
          </h2>
          <p className="text-sm font-semibold opacity-90">
            {unit.title} — {unit.description}
          </p>
        </div>
        <div
          aria-hidden
          className="flex size-11 items-center justify-center rounded-xl border-2 border-white/40"
        >
          <CourseIcon className="size-6" />
        </div>
      </div>

      {/* Island path */}
      <ol className="relative flex flex-col items-center gap-12">
        {unit.lessons.map((lesson, i) => {
          const done = completed.includes(lesson.id);
          const unlocked = isUnlocked(lesson.id);
          const isCurrent = lesson.id === currentLessonId;
          const offset = PATH_OFFSETS[(i + unitNumber) % PATH_OFFSETS.length];
          const Decor = DECOR[(i + unitNumber) % DECOR.length];

          const circleBase =
            "btn-3d flex size-18 items-center justify-center rounded-full text-white";

          return (
            <li
              key={lesson.id}
              className="relative"
              style={{ transform: `translateX(${offset}px)` }}
            >
              {/* Greenery on the opposite side of the path */}
              {!isCurrent && (
                <Decor
                  aria-hidden
                  className={cn(
                    "absolute top-1/2 size-9 -translate-y-1/2 text-duo-green/50",
                    offset > 0 ? "-left-24 -rotate-12" : "-right-24 rotate-12"
                  )}
                  strokeWidth={1.8}
                />
              )}
              {isCurrent && (
                <span
                  aria-hidden
                  className="bounce-slow absolute -top-9 left-1/2 z-10 -translate-x-1/2 rounded-xl border-2 border-duo-gray bg-white px-3 py-1 text-sm font-extrabold tracking-wide whitespace-nowrap"
                  style={{ color: unit.color }}
                >
                  START
                </span>
              )}

              {/* Mascot cheers beside the current island */}
              {isCurrent && (
                <Mascot className="absolute top-1/2 -right-28 size-20 -translate-y-1/2" />
              )}

              {unlocked ? (
                <Link
                  href={`/lesson/${lesson.id}`}
                  aria-label={`${lesson.title}. ${done ? "Completed — practice again." : "Start lesson."}`}
                  onFocus={() =>
                    speak(`${lesson.title}. ${done ? "Completed." : "Ready to start."}`)
                  }
                  className={cn(circleBase, "focus-visible:ring-4 focus-visible:ring-ring focus-visible:outline-none")}
                  style={
                    done
                      ? { backgroundColor: "#ffc800", ["--btn-shadow" as string]: "#e6a800" }
                      : { backgroundColor: unit.color, ["--btn-shadow" as string]: unit.colorDark }
                  }
                >
                  {done ? (
                    <Check className="size-8" strokeWidth={4} aria-hidden />
                  ) : (
                    <Star className="size-8 fill-white" aria-hidden />
                  )}
                </Link>
              ) : (
                <div
                  aria-label={`${lesson.title}. Locked — finish earlier lessons first.`}
                  role="img"
                  className={cn(circleBase, "bg-duo-gray text-duo-gray-dark [--btn-shadow:#cfcfcf]")}
                >
                  <Lock className="size-7" aria-hidden />
                </div>
              )}

              <span
                aria-hidden
                className="absolute -bottom-7 left-1/2 -translate-x-1/2 text-xs font-bold whitespace-nowrap text-muted-foreground"
              >
                {lesson.title}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
