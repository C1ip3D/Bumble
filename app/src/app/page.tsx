"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  Dumbbell,
  Lock,
  Menu,
  Mic,
  RotateCcw,
  Star,
  Trophy,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BeeSide } from "@/components/mascot";
import { NatureScene } from "@/components/nature-scene";
import {
  courseLessons,
  getCourse,
  type CourseId,
  type Lesson,
  type NodeType,
  type Section,
  type Unit,
} from "@/lib/lessons";
import {
  clearVisionProfile,
  getVisionProfile,
  setVisionProfile,
  type VisionProfile,
} from "@/lib/profile";
import { useProgress } from "@/lib/progress";
import { useBrailleInput, useConnection } from "@/lib/connection/provider";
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

/* ─── Survey (first-run onboarding) ─────────────────────────────────────── */

const STEP1_INTRO =
  "Welcome to Bumble. Choose how you will learn. " +
  "Press key 1 or dot 1 for blind or low vision. " +
  "Press key 2 or dot 2 for deaf. " +
  "Press key 3 or dot 4 for deaf-blind. " +
  "Press key 4 or dot 5 for sighted learner.";

const STEP2_INTRO =
  "You selected sighted. Which language would you like to learn? " +
  "Press key 1 or dot 1to learn Braille. " +
  "Press key 2 or dot 2 to learn Morse code.";

// Dot masks in MCQ mode: dot1=1, dot2=2, dot4=8, dot5=16
const STEP1_OPTIONS: { label: string; icon: string; desc: string; dotLabel: string; keyLabel: string; mask: number; profile: VisionProfile | "sighted" }[] = [
  { label: "Blind or low vision",  icon: "🦯", desc: "Learn to read braille by touch and audio.",       dotLabel: "Dot 1", keyLabel: "Key 1", mask: 1,  profile: "blind"    },
  { label: "Deaf",                 icon: "🦻", desc: "Learn morse code by tapping dot 1.",              dotLabel: "Dot 2", keyLabel: "Key 2", mask: 2,  profile: "deaf"     },
  { label: "Deaf-Blind",           icon: "🤟", desc: "Learn to read braille by touch.",                 dotLabel: "Dot 4", keyLabel: "Key 3", mask: 8,  profile: "deafblind"},
  { label: "Sighted learner",      icon: "👁️", desc: "Learn braille or morse visually.",               dotLabel: "Dot 5", keyLabel: "Key 4", mask: 16, profile: "sighted"  },
];

function SurveyScreen({ onSelect }: { onSelect: (v: VisionProfile) => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const { sendCommand } = useConnection();
  const intro = step === 1 ? STEP1_INTRO : STEP2_INTRO;

  // Switch board to MCQ mode for the survey; restore type mode when unmounting.
  useEffect(() => {
    sendCommand(0x11);
    return () => { sendCommand(0x10); };
  }, [sendCommand]);

  // Speak the intro as soon as possible; retry on first interaction.
  useEffect(() => {
    speak(intro);
    function retry() { speak(intro); }
    window.addEventListener("pointerdown", retry, { once: true });
    window.addEventListener("keydown",    retry, { once: true });
    return () => {
      window.removeEventListener("pointerdown", retry);
      window.removeEventListener("keydown",    retry);
    };
  }, [intro]);

  function handleStep1(profile: VisionProfile | "sighted") {
    if (profile === "sighted") { setStep(2); return; }
    onSelect(profile);
  }

  // Step 1 keyboard shortcuts: 1→blind, 2→deaf, 3→deafblind, 4→sighted
  // Step 2 keyboard shortcuts: 1→sighted-braille, 2→sighted-morse
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (step === 1) {
        if (e.key === "1") handleStep1("blind");
        if (e.key === "2") handleStep1("deaf");
        if (e.key === "3") handleStep1("deafblind");
        if (e.key === "4") handleStep1("sighted");
      } else {
        if (e.key === "1") onSelect("sighted-braille");
        if (e.key === "2") onSelect("sighted-morse");
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, onSelect]);

  // BumbleBoard MCQ: dot1=1, dot2=2, dot4=8, dot5=16
  useBrailleInput((e) => {
    if (e.type !== "dots") return;
    if (step === 1) {
      const opt = STEP1_OPTIONS.find((o) => o.mask === e.mask);
      if (opt) handleStep1(opt.profile);
    } else {
      if (e.mask === 1) onSelect("sighted-braille");
      if (e.mask === 2) onSelect("sighted-morse");
    }
  });

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-10 px-6 py-16 text-center">
      <p role="status" aria-live="assertive" aria-atomic="true" className="sr-only">
        {intro}
      </p>

      <div className="flex flex-col items-center gap-3">
        <span aria-hidden className="text-6xl">🐝</span>
        <h1 className="text-4xl font-extrabold tracking-tight">Welcome to Bumble</h1>
        {step === 1 ? (
          <p className="max-w-sm text-lg text-muted-foreground">
            How will you be using this app? Choose below or press a key / dot on your BumbleBoard.
          </p>
        ) : (
          <p className="max-w-sm text-lg text-muted-foreground">
            Which language would you like to learn?
          </p>
        )}
      </div>

      {step === 1 ? (
        <div className="grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
          {STEP1_OPTIONS.map((opt) => (
            <button
              key={opt.profile}
              onClick={() => handleStep1(opt.profile)}
              className="btn-3d flex flex-col items-center gap-4 rounded-3xl border-2 border-border bg-card p-6 text-left transition-colors hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring [--btn-shadow:var(--border)]"
              aria-label={`${opt.label} — press ${opt.keyLabel} or ${opt.dotLabel}`}
            >
              <span aria-hidden className="text-4xl">{opt.icon}</span>
              <div className="flex-1">
                <p className="text-lg font-extrabold">{opt.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{opt.desc}</p>
              </div>
              <span aria-hidden className="mt-1 rounded-full border-2 border-primary/30 bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary">
                {opt.dotLabel} · {opt.keyLabel}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid w-full max-w-lg grid-cols-1 gap-4 sm:grid-cols-2">
          <button
            onClick={() => onSelect("sighted-braille")}
            className="btn-3d flex flex-col items-center gap-4 rounded-3xl border-2 border-border bg-card p-8 text-left transition-colors hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring [--btn-shadow:var(--border)]"
            aria-label="Learn Braille — press key 1 or dot 1"
          >
            <span aria-hidden className="text-5xl">⠃</span>
            <div className="flex-1">
              <p className="text-xl font-extrabold">Learn Braille</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Type letters on the dot grid or your BumbleBoard.
              </p>
            </div>
            <span aria-hidden className="mt-2 rounded-full border-2 border-primary/30 bg-primary/10 px-4 py-1 text-sm font-extrabold text-primary">
              Dot 1 · Key 1
            </span>
          </button>

          <button
            onClick={() => onSelect("sighted-morse")}
            className="btn-3d flex flex-col items-center gap-4 rounded-3xl border-2 border-border bg-card p-8 text-left transition-colors hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring [--btn-shadow:var(--border)]"
            aria-label="Learn Morse code — press key 2 or dot 2"
          >
            <span aria-hidden className="text-5xl">·−</span>
            <div className="flex-1">
              <p className="text-xl font-extrabold">Learn Morse Code</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Tap dot 1: short for dit, long for dah.
              </p>
            </div>
            <span aria-hidden className="mt-2 rounded-full border-2 border-primary/30 bg-primary/10 px-4 py-1 text-sm font-extrabold text-primary">
              Dot 2 · Key 2
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── Hamburger side menu ────────────────────────────────────────────────── */

function SideMenu({ onResetProfile }: { onResetProfile: () => void }) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handle(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function handle(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [open]);

  return (
    <div className="relative" ref={panelRef}>
      <Button
        variant="ghost"
        size="icon"
        className="size-12"
        aria-label="Open menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
      </Button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-56 rounded-2xl border bg-card shadow-xl"
        >
          <div className="p-2">
            <button
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onResetProfile();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-base font-semibold hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            >
              <RotateCcw className="size-5 text-muted-foreground" aria-hidden />
              Reset profile
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Home page ──────────────────────────────────────────────────────────── */

export default function HomePage() {
  // Three-state: "loading" prevents SSR mismatch, null triggers survey.
  const [profile, setProfile] = useState<VisionProfile | null | "loading">("loading");
  const { completedLessons: completed } = useProgress();

  useEffect(() => {
    setProfile(getVisionProfile());
  }, []);

  function handleSelect(v: VisionProfile) {
    setVisionProfile(v);
    setProfile(v);
  }

  function handleReset() {
    clearVisionProfile();
    setProfile(null);
  }

  if (profile === "loading") return null;
  if (profile === null) return <SurveyScreen onSelect={handleSelect} />;

  const courseId: CourseId =
    profile === "blind" || profile === "deafblind" ? "read"
    : profile === "deaf" || profile === "sighted-morse" ? "morse"
    : "write"; // sighted-braille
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
      {/* Top bar: course title + hamburger */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold">{course.title}</h1>
          <p className="text-muted-foreground">{course.description}</p>
        </div>
        <SideMenu onResetProfile={handleReset} />
      </div>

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

/* ─── Section / Unit / Path node (unchanged structure) ──────────────────── */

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

const COL = 320;
const CX = COL / 2;
const AMP = 80;
const SLOT = 204;
const WAVE = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];

const nodeFactor = (i: number) => WAVE[i % WAVE.length];
const nodeX = (i: number) => CX + nodeFactor(i) * AMP;
const nodeY = (i: number) => i * SLOT + SLOT / 2;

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
  const sceneIndex = unit.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const rigorLabel = ["Gentle", "Steady", "Tough"][unit.rigor - 1];
  const points = unit.lessons.map((_, i) => ({ x: nodeX(i), y: nodeY(i) }));
  const height = unit.lessons.length * SLOT;

  return (
    <section aria-labelledby={`${unit.id}-title`}>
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

      <div className="relative mx-auto" style={{ width: COL, height }}>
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
