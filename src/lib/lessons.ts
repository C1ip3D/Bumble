/**
 * Course content and exercise generation for the Duolingo-style app.
 *
 * Two courses share one letter curriculum:
 *  - "read":  Braille → English (recognize cells, answer in English)
 *  - "write": English → Braille (type letters and words on the keyboard)
 */

import { describeDots } from "./braille";

export type CourseId = "read" | "write";

export interface Lesson {
  id: string;
  courseId: CourseId;
  title: string;
  /** New letters introduced in this lesson. */
  letters: string[];
  /** Letters from earlier lessons mixed in for review. */
  review: string[];
  /** Short words spellable with letters known by the end of this lesson. */
  words: string[];
}

export interface Unit {
  id: string;
  title: string;
  description: string;
  /** Duolingo-ish accent color for the unit banner and active island. */
  color: string;
  colorDark: string;
  lessons: Lesson[];
}

export interface Course {
  id: CourseId;
  title: string;
  shortTitle: string;
  description: string;
  units: Unit[];
}

/* ------------------------------------------------------------------ */
/* Shared curriculum                                                    */
/* ------------------------------------------------------------------ */

interface LessonSpec {
  title: string;
  letters: string[];
  review: string[];
  words: string[];
}

interface UnitSpec {
  title: string;
  description: string;
  lessons: LessonSpec[];
}

/** Nature-inspired unit colors, distinct per course so switching is obvious. */
const UNIT_PALETTES: Record<CourseId, { color: string; colorDark: string; name: string }[]> = {
  // Reading: a walk from the forest to the sunset.
  read: [
    { name: "Leaf", color: "#58cc02", colorDark: "#46a302" },
    { name: "River", color: "#10b5a5", colorDark: "#0c8f84" },
    { name: "Wildflower", color: "#a78bfa", colorDark: "#8b5cf6" },
    { name: "Sunset", color: "#f59e0b", colorDark: "#d97706" },
  ],
  // Writing: warm earth tones.
  write: [
    { name: "Clay", color: "#e0764f", colorDark: "#bf5b39" },
    { name: "Moss", color: "#87a922", colorDark: "#6c8a18" },
    { name: "Berry", color: "#c163d9", colorDark: "#a24bba" },
    { name: "Ocean", color: "#3b82f6", colorDark: "#2563eb" },
  ],
};

const CURRICULUM: UnitSpec[] = [
  {
    title: "First Letters",
    description: "The first ten letters, a through j",
    lessons: [
      { title: "A, B, C", letters: ["a", "b", "c"], review: [], words: ["cab", "abc"] },
      { title: "D, E, F", letters: ["d", "e", "f"], review: ["a", "b", "c"], words: ["bed", "fed", "face", "cafe"] },
      { title: "G, H, I, J", letters: ["g", "h", "i", "j"], review: ["d", "e", "f"], words: ["hi", "big", "jig", "head"] },
    ],
  },
  {
    title: "Building Up",
    description: "Letters k through t — each adds dot 3",
    lessons: [
      { title: "K, L, M", letters: ["k", "l", "m"], review: ["a", "b", "c", "h", "i"], words: ["milk", "lamb", "calm"] },
      { title: "N, O, P", letters: ["n", "o", "p"], review: ["k", "l", "m"], words: ["pen", "nap", "pond", "lamp"] },
      { title: "Q, R, S, T", letters: ["q", "r", "s", "t"], review: ["n", "o", "p"], words: ["rat", "stop", "rest", "sport"] },
    ],
  },
  {
    title: "Finishing the Alphabet",
    description: "Letters u through z — each adds dot 6",
    lessons: [
      { title: "U, V, W", letters: ["u", "v", "w"], review: ["e", "k", "t"], words: ["wet", "vow", "value"] },
      { title: "X, Y, Z", letters: ["x", "y", "z"], review: ["u", "v", "w"], words: ["yes", "zoo", "wax", "lazy"] },
    ],
  },
  {
    title: "Words & Sentences",
    description: "Put it all together with everyday words",
    lessons: [
      { title: "Everyday Words", letters: [], review: "abcdefghijklmnopqrstuvwxyz".split(""), words: ["hello", "world", "thank", "you", "good", "day"] },
      { title: "Challenge Round", letters: [], review: "abcdefghijklmnopqrstuvwxyz".split(""), words: ["braille", "learn", "friend", "speak", "touch"] },
    ],
  },
];

function makeCourse(id: CourseId, title: string, shortTitle: string, description: string): Course {
  let lessonNum = 0;
  return {
    id,
    title,
    shortTitle,
    description,
    units: CURRICULUM.map((u, ui) => {
      const palette = UNIT_PALETTES[id][ui % UNIT_PALETTES[id].length];
      return {
        id: `${id}-unit-${ui + 1}`,
        title: u.title,
        description: u.description,
        color: palette.color,
        colorDark: palette.colorDark,
        lessons: u.lessons.map((l) => {
          lessonNum += 1;
          return { ...l, id: `${id}-l${lessonNum}`, courseId: id };
        }),
      };
    }),
  };
}

export const COURSES: Course[] = [
  makeCourse(
    "read",
    "Braille → English",
    "Read braille",
    "Recognize braille cells by sight and sound, and read whole words."
  ),
  makeCourse(
    "write",
    "English → Braille",
    "Write braille",
    "Type letters and words in braille on your BrailleKeys keyboard."
  ),
];

export function getCourse(id: CourseId): Course {
  return COURSES.find((c) => c.id === id)!;
}

export function courseLessons(courseId: CourseId): Lesson[] {
  return getCourse(courseId).units.flatMap((u) => u.lessons);
}

export function getLesson(id: string): Lesson | undefined {
  return COURSES.flatMap((c) => c.units)
    .flatMap((u) => u.lessons)
    .find((l) => l.id === id);
}

export function getUnitForLesson(id: string): Unit | undefined {
  return COURSES.flatMap((c) => c.units).find((u) =>
    u.lessons.some((l) => l.id === id)
  );
}

export function getNextLesson(id: string): Lesson | undefined {
  const lesson = getLesson(id);
  if (!lesson) return undefined;
  const lessons = courseLessons(lesson.courseId);
  const idx = lessons.findIndex((l) => l.id === id);
  return lessons[idx + 1];
}

/* ------------------------------------------------------------------ */
/* Exercise generation                                                  */
/* ------------------------------------------------------------------ */

export type Exercise =
  | { kind: "learn"; letter: string } // intro card
  | { kind: "read"; letter: string; choices: string[] } // shown a cell, pick the letter
  | { kind: "listen"; letter: string; choices: string[] } // hear dots, pick the letter
  | { kind: "wordRead"; word: string; choices: string[] } // shown a braille word, pick the English word
  | { kind: "type"; letter: string } // prompted a letter, press its dots
  | { kind: "word"; word: string }; // spell a word letter by letter

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickChoices(answer: string, pool: string[], count = 4): string[] {
  const distractors = shuffle([...new Set(pool)].filter((c) => c !== answer)).slice(0, count - 1);
  return shuffle([answer, ...distractors]);
}

const FULL_ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");
const ALL_WORDS = [...new Set(CURRICULUM.flatMap((u) => u.lessons).flatMap((l) => l.words))];

/** Build the exercise sequence for a lesson, shaped by its course. */
export function buildExercises(lesson: Lesson): Exercise[] {
  const known = [...lesson.letters, ...lesson.review];
  const pool = known.length >= 4 ? known : FULL_ALPHABET;
  const exercises: Exercise[] = [];
  const isRead = lesson.courseId === "read";

  // Introduce each new letter, then immediately practice it.
  for (const letter of lesson.letters) {
    exercises.push({ kind: "learn", letter });
    if (isRead) {
      exercises.push({ kind: "read", letter, choices: pickChoices(letter, pool) });
      exercises.push({ kind: "listen", letter, choices: pickChoices(letter, pool) });
    } else {
      exercises.push({ kind: "type", letter });
    }
  }

  // Mixed review of new + old letters.
  const reviewLetters = shuffle(known).slice(0, isRead ? 4 : 3);
  for (const letter of reviewLetters) {
    if (isRead) {
      exercises.push(
        Math.random() < 0.5
          ? { kind: "read", letter, choices: pickChoices(letter, pool) }
          : { kind: "listen", letter, choices: pickChoices(letter, pool) }
      );
    } else {
      exercises.push({ kind: "type", letter });
    }
  }

  // Finish with words.
  for (const word of shuffle(lesson.words).slice(0, 2)) {
    exercises.push(
      isRead
        ? { kind: "wordRead", word, choices: pickChoices(word, ALL_WORDS) }
        : { kind: "word", word }
    );
  }

  return exercises;
}

/** Spoken prompt for an exercise, used for the auditory UI. */
export function exercisePrompt(ex: Exercise): string {
  switch (ex.kind) {
    case "learn":
      return `New letter: ${ex.letter.toUpperCase()}. In braille, ${ex.letter.toUpperCase()} is ${describeDots(ex.letter)}.`;
    case "read":
      return "Which letter is shown in braille? Choose an answer.";
    case "listen":
      return `Which letter is ${describeDots(ex.letter)}?`;
    case "wordRead":
      return "Read the braille word, then choose what it says.";
    case "type":
      return `Type the letter ${ex.letter.toUpperCase()} on your braille keyboard.`;
    case "word":
      return `Spell the word: ${ex.word}. ${ex.word.toUpperCase().split("").join(", ")}.`;
  }
}
