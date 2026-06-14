/**
 * Course content and exercise generation, modeled on the Duolingo learning
 * path: Sections → Units → Levels (lesson nodes). Two courses share one
 * curriculum:
 *  - "read":  Braille → English (recognize cells, build words/sentences)
 *  - "write": English → Braille (type letters, numbers, and words)
 *
 * Each unit has its own color and a rigor (1–3) that ramps difficulty as you
 * progress. Standard lesson nodes are kept a uniform size; practice, story,
 * and review nodes are intentionally shorter/longer (as on Duolingo).
 */

import {
  describeDots,
  describeMaskDots,
  numberToMasks,
  PUNCT_BY_NAME,
  PUNCTUATION,
  type DotMask,
} from "./braille";

export type CourseId = "read" | "write" | "morse";

/** Path node kinds, mirroring Duolingo's star / dumbbell / book / trophy. */
export type NodeType = "lesson" | "practice" | "story" | "review";

export type Rigor = 1 | 2 | 3;

export interface Lesson {
  id: string;
  courseId: CourseId;
  title: string;
  nodeType: NodeType;
  rigor: Rigor;
  /** New letters introduced in this lesson. */
  letters: string[];
  /** Letters from earlier lessons mixed in for review. */
  review: string[];
  /** Short words to read/spell. */
  words: string[];
  /** Number strings (e.g. "42") to drill. */
  numbers: string[];
  /** Punctuation names (e.g. "comma") to drill. */
  punctuation: string[];
  /** Short sentences for the sentence builder. */
  sentences: string[];
}

export interface Unit {
  id: string;
  title: string;
  description: string;
  rigor: Rigor;
  /** Distinct path color and its darker press-shade. */
  color: string;
  colorDark: string;
  lessons: Lesson[];
}

export interface Section {
  id: string;
  title: string;
  /** CEFR-style level label, e.g. "A1". */
  level: string;
  description: string;
  units: Unit[];
}

export interface Course {
  id: CourseId;
  title: string;
  shortTitle: string;
  description: string;
  sections: Section[];
}

/* ------------------------------------------------------------------ */
/* Curriculum spec                                                      */
/* ------------------------------------------------------------------ */

interface LessonSpec {
  title: string;
  nodeType?: NodeType;
  letters?: string[];
  review?: string[];
  words?: string[];
  numbers?: string[];
  punctuation?: string[];
  sentences?: string[];
}

interface UnitSpec {
  title: string;
  description: string;
  rigor: Rigor;
  lessons: LessonSpec[];
}

interface SectionSpec {
  title: string;
  level: string;
  description: string;
  units: UnitSpec[];
}

const AZ = "abcdefghijklmnopqrstuvwxyz".split("");
const AJ = "abcdefghij".split("");
const KT = "klmnopqrst".split("");
const ALL_PUNCT = PUNCTUATION.map((p) => p.name);

/**
 * Many colors for the road map — one distinct hue per unit, Duolingo-style.
 * Cycled by global unit index, offset per course so the two paths differ.
 */
const UNIT_COLORS: { color: string; colorDark: string }[] = [
  { color: "#58cc02", colorDark: "#46a302" }, // green
  { color: "#1cb0f6", colorDark: "#1899d6" }, // blue
  { color: "#ce82ff", colorDark: "#a568cc" }, // purple
  { color: "#ff9600", colorDark: "#e08600" }, // orange
  { color: "#ff4b4b", colorDark: "#ea2b2b" }, // red
  { color: "#2bd4bd", colorDark: "#1fa392" }, // teal
  { color: "#ff86d0", colorDark: "#e35aad" }, // pink
  { color: "#ffc800", colorDark: "#e6a800" }, // bee gold
  { color: "#9b6dff", colorDark: "#7a4fd6" }, // violet
  { color: "#3b82f6", colorDark: "#2563eb" }, // indigo
];

const CURRICULUM: SectionSpec[] = [
  {
    title: "Braille Basics",
    level: "A1",
    description: "Meet the alphabet, one cell at a time",
    units: [
      {
        title: "First Letters",
        description: "a through j — the foundation of every cell",
        rigor: 1,
        lessons: [
          { title: "A, B, C", letters: ["a", "b", "c"], words: ["cab", "abc"] },
          { title: "D, E, F", letters: ["d", "e", "f"], review: ["a", "b", "c"], words: ["bed", "fed", "ace", "bead"] },
          { title: "G, H, I, J", letters: ["g", "h", "i", "j"], review: ["d", "e", "f"], words: ["hi", "big", "jig", "bag"] },
          { title: "Practice", nodeType: "practice", review: AJ, words: ["fig", "dab", "cage"] },
          { title: "Unit Review", nodeType: "review", review: AJ, words: ["beach", "decade", "badge"] },
        ],
      },
      {
        title: "Next Letters",
        description: "k through t — each adds dot 3",
        rigor: 1,
        lessons: [
          { title: "K, L, M", letters: ["k", "l", "m"], review: ["a", "e", "i"], words: ["elk", "ill", "milk"] },
          { title: "N, O, P", letters: ["n", "o", "p"], review: ["k", "l", "m"], words: ["pen", "nap", "lion"] },
          { title: "Q, R, S, T", letters: ["q", "r", "s", "t"], review: ["n", "o", "p"], words: ["rat", "sit", "star", "trip"] },
          { title: "Practice", nodeType: "practice", review: KT, words: ["print", "sort", "plank"] },
          { title: "Unit Review", nodeType: "review", review: [...AJ, ...KT], words: ["planet", "kitten", "import"] },
        ],
      },
      {
        title: "Last Letters",
        description: "u through z — each adds dot 6",
        rigor: 2,
        lessons: [
          { title: "U, V, W", letters: ["u", "v", "w"], review: ["e", "k", "t"], words: ["up", "vet", "wet", "view"] },
          { title: "X, Y, Z", letters: ["x", "y", "z"], review: ["u", "v", "w"], words: ["yes", "zoo", "wax", "lazy"] },
          { title: "Practice", nodeType: "practice", review: AZ, words: ["quiz", "vowel", "exit"] },
          { title: "Story: Buzzy's Day", nodeType: "story", words: ["bee", "sun", "fly"], sentences: ["the bee can fly", "buzzy likes the sun"] },
          { title: "Unit Review", nodeType: "review", review: AZ, words: ["zigzag", "fizzy", "oxygen"] },
        ],
      },
    ],
  },
  {
    title: "Words & Numbers",
    level: "A2",
    description: "Everyday words, digits, and punctuation",
    units: [
      {
        title: "Short Words",
        description: "Read and spell things around you",
        rigor: 2,
        lessons: [
          { title: "Animals", review: AZ, words: ["cat", "dog", "fish", "bird"] },
          { title: "Food", review: AZ, words: ["cake", "milk", "rice", "soup"] },
          { title: "Practice", nodeType: "practice", review: AZ, words: ["home", "tree", "book", "door"] },
          { title: "Unit Review", nodeType: "review", review: AZ, words: ["garden", "yellow", "summer"] },
        ],
      },
      {
        title: "Numbers",
        description: "Digits 0–9 with the number sign",
        rigor: 2,
        lessons: [
          { title: "1, 2, 3", numbers: ["1", "2", "3"] },
          { title: "4, 5, 6", numbers: ["4", "5", "6"] },
          { title: "7, 8, 9, 0", numbers: ["7", "8", "9", "0"] },
          { title: "Practice", nodeType: "practice", numbers: ["12", "7", "30", "9", "45"] },
          { title: "Unit Review", nodeType: "review", numbers: ["100", "26", "8", "53", "2024"] },
        ],
      },
      {
        title: "Punctuation",
        description: "Commas, periods, and the marks between words",
        rigor: 2,
        lessons: [
          { title: "Comma & Period", punctuation: ["comma", "period"] },
          { title: "Question & Exclaim", punctuation: ["question mark", "exclamation mark"] },
          { title: "More Marks", punctuation: ["colon", "semicolon", "apostrophe", "hyphen"] },
          { title: "Unit Review", nodeType: "review", punctuation: ALL_PUNCT },
        ],
      },
    ],
  },
  {
    title: "Reading & Writing",
    level: "B1",
    description: "Whole phrases, stories, and mastery",
    units: [
      {
        title: "Everyday Phrases",
        description: "Build short sentences from a word bank",
        rigor: 3,
        lessons: [
          { title: "Greetings", review: AZ, words: ["hi", "hello", "bye"], sentences: ["hi there", "good day"] },
          { title: "Simple Sentences", review: AZ, sentences: ["i see a cat", "the dog is big", "we like to read"] },
          { title: "Story: At the Park", nodeType: "story", sentences: ["the park is fun", "a kid runs fast", "birds sing in the tree"] },
          { title: "Unit Review", nodeType: "review", review: AZ, sentences: ["braille is fun to learn", "read with your fingers"] },
        ],
      },
      {
        title: "Mastery",
        description: "Letters, numbers, and sentences together",
        rigor: 3,
        lessons: [
          { title: "Mixed Review", review: AZ, words: ["braille", "learn", "friend"], numbers: ["7", "42"] },
          { title: "Challenge", review: AZ, sentences: ["practice every single day", "you can read anything now"] },
          { title: "Legendary", nodeType: "review", review: AZ, sentences: ["congratulations on finishing", "keep buzzing along"] },
        ],
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Build courses from the spec                                          */
/* ------------------------------------------------------------------ */

function resolveLesson(spec: LessonSpec, courseId: CourseId, unitRigor: Rigor, lessonNum: number): Lesson {
  return {
    id: `${courseId}-l${lessonNum}`,
    courseId,
    title: spec.title,
    nodeType: spec.nodeType ?? "lesson",
    rigor: unitRigor,
    letters: spec.letters ?? [],
    review: spec.review ?? [],
    words: spec.words ?? [],
    numbers: spec.numbers ?? [],
    punctuation: spec.punctuation ?? [],
    sentences: spec.sentences ?? [],
  };
}

function makeCourse(id: CourseId, title: string, shortTitle: string, description: string): Course {
  let lessonNum = 0;
  let unitIdx = 0;
  // Offset the color cycle per course so the two paths look distinct.
  const colorOffset = id === "write" ? 4 : 0;
  return {
    id,
    title,
    shortTitle,
    description,
    sections: CURRICULUM.map((s, si) => ({
      id: `${id}-s${si + 1}`,
      title: s.title,
      level: s.level,
      description: s.description,
      units: s.units.map((u) => {
        const palette = UNIT_COLORS[(unitIdx + colorOffset) % UNIT_COLORS.length];
        unitIdx += 1;
        return {
          id: `${id}-u${unitIdx}`,
          title: u.title,
          description: u.description,
          rigor: u.rigor,
          color: palette.color,
          colorDark: palette.colorDark,
          lessons: u.lessons.map((l) => {
            lessonNum += 1;
            return resolveLesson(l, id, u.rigor, lessonNum);
          }),
        };
      }),
    })),
  };
}

/* ------------------------------------------------------------------ */
/* Morse code                                                           */
/* ------------------------------------------------------------------ */

/** International morse code: letter → dit/dah pattern. */
export const MORSE_TABLE: Record<string, string> = {
  a: ".-",   b: "-...", c: "-.-.", d: "-..",  e: ".",
  f: "..-.", g: "--.",  h: "....", i: "..",   j: ".---",
  k: "-.-",  l: ".-..", m: "--",   n: "-.",   o: "---",
  p: ".--.", q: "--.-", r: ".-.",  s: "...",  t: "-",
  u: "..-",  v: "...-", w: ".--",  x: "-..-", y: "-.--", z: "--..",
};

function morseToSpeech(pattern: string): string {
  return pattern.split("").map((c) => (c === "." ? "dit" : "dah")).join(" ");
}

const MORSE_LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");

// First 17 letters introduced across units 1 & 2
const MORSE_BASICS = ["e", "t", "i", "a", "n", "s", "o", "m", "r", "d", "l", "u", "h", "g", "c", "f", "w"];

const MORSE_CURRICULUM: SectionSpec[] = [
  {
    title: "Morse Basics",
    level: "A1",
    description: "Simple patterns with just a few dits and dahs",
    units: [
      {
        title: "Simple Signals",
        description: "E, T, I, A, N, S, O, M — the most common letters",
        rigor: 1,
        lessons: [
          { title: "E and T", letters: ["e", "t"] },
          { title: "I, A, N", letters: ["i", "a", "n"], review: ["e", "t"] },
          { title: "S, O, M", letters: ["s", "o", "m"], review: ["e", "t", "i", "a", "n"] },
          { title: "Practice", nodeType: "practice", review: ["e", "t", "i", "a", "n", "s", "o", "m"] },
          { title: "Unit Review", nodeType: "review", review: ["e", "t", "i", "a", "n", "s", "o", "m"] },
        ],
      },
      {
        title: "Growing Signals",
        description: "R, D, L, U, H, G, C, F, W",
        rigor: 1,
        lessons: [
          { title: "R, D, L", letters: ["r", "d", "l"], review: ["e", "t", "a", "i", "n"] },
          { title: "U, H, G", letters: ["u", "h", "g"], review: ["r", "d", "l"] },
          { title: "C, F, W", letters: ["c", "f", "w"], review: ["u", "h", "g"] },
          { title: "Practice", nodeType: "practice", review: MORSE_BASICS },
          { title: "Unit Review", nodeType: "review", review: MORSE_BASICS },
        ],
      },
    ],
  },
  {
    title: "Full Alphabet",
    level: "A2",
    description: "All 26 letters — harder patterns and mastery",
    units: [
      {
        title: "Longer Codes",
        description: "K, B, V, J, Y, P, X, Q, Z — the tricky ones",
        rigor: 2,
        lessons: [
          { title: "K, B, V", letters: ["k", "b", "v"], review: ["e", "t", "a", "n", "i", "m"] },
          { title: "J, Y, P", letters: ["j", "y", "p"], review: ["k", "b", "v"] },
          { title: "X, Q, Z", letters: ["x", "q", "z"], review: ["j", "y", "p"] },
          { title: "Practice", nodeType: "practice", review: MORSE_LETTERS },
          { title: "Unit Review", nodeType: "review", review: MORSE_LETTERS },
        ],
      },
      {
        title: "Mastery",
        description: "All 26 letters, mixed and timed",
        rigor: 3,
        lessons: [
          { title: "Mixed Challenge", nodeType: "lesson", review: MORSE_LETTERS },
          { title: "Speed Round", nodeType: "practice", review: MORSE_LETTERS },
          { title: "Legendary", nodeType: "review", review: MORSE_LETTERS },
        ],
      },
    ],
  },
];

function makeMorseCourse(): Course {
  let lessonNum = 0;
  let unitIdx = 0;
  const colorOffset = 7;
  return {
    id: "morse",
    title: "Morse Code",
    shortTitle: "Morse",
    description: "Tap messages with dot 1 — short press for dit, long press for dah.",
    sections: MORSE_CURRICULUM.map((s, si) => ({
      id: `morse-s${si + 1}`,
      title: s.title,
      level: s.level,
      description: s.description,
      units: s.units.map((u) => {
        const palette = UNIT_COLORS[(unitIdx + colorOffset) % UNIT_COLORS.length];
        unitIdx += 1;
        return {
          id: `morse-u${unitIdx}`,
          title: u.title,
          description: u.description,
          rigor: u.rigor,
          color: palette.color,
          colorDark: palette.colorDark,
          lessons: u.lessons.map((l) => {
            lessonNum += 1;
            return {
              id: `morse-l${lessonNum}`,
              courseId: "morse" as CourseId,
              title: l.title,
              nodeType: l.nodeType ?? "lesson",
              rigor: u.rigor,
              letters: l.letters ?? [],
              review: l.review ?? [],
              words: [],
              numbers: [],
              punctuation: [],
              sentences: [],
            };
          }),
        };
      }),
    })),
  };
}

function buildMorseExercises(lesson: Lesson): Exercise[] {
  const known = uniq([...lesson.letters, ...lesson.review]);
  const pool = known.length >= 4 ? known : MORSE_LETTERS;
  const size = targetSize(lesson.nodeType);
  const ex: Exercise[] = [];

  // Intro new letters for standard lesson nodes
  if (lesson.nodeType === "lesson") {
    for (const letter of lesson.letters) {
      ex.push({ kind: "morseLearn", letter });
      ex.push({ kind: "morseType", letter });
    }
  }

  // MCQ review rounds
  for (const letter of shuffle(known).slice(0, 3)) {
    if (pool.length >= 4) {
      ex.push({ kind: "morseRead", letter, choices: pickChoices(letter, pool, 4) });
    }
  }

  // Typing review rounds
  for (const letter of shuffle(known).slice(0, 2)) {
    ex.push({ kind: "morseType", letter });
  }

  // Pad to target size
  while (ex.length < size) {
    const letter = known[Math.floor(Math.random() * known.length)];
    if (Math.random() < 0.6 || pool.length < 4) {
      ex.push({ kind: "morseType", letter });
    } else {
      ex.push({ kind: "morseRead", letter, choices: pickChoices(letter, pool, 4) });
    }
  }

  return ex.slice(0, size);
}

export const COURSES: Course[] = [
  makeCourse(
    "read",
    "Braille → English",
    "Read braille",
    "Recognize cells, read words and sentences, and decode numbers."
  ),
  makeCourse(
    "write",
    "English → Braille",
    "Write braille",
    "Type letters, numbers, and whole words on your Bumble keyboard."
  ),
  makeMorseCourse(),
];

export function getCourse(id: CourseId): Course {
  return COURSES.find((c) => c.id === id)!;
}

export function courseUnits(courseId: CourseId): Unit[] {
  return getCourse(courseId).sections.flatMap((s) => s.units);
}

export function courseLessons(courseId: CourseId): Lesson[] {
  return courseUnits(courseId).flatMap((u) => u.lessons);
}

function allUnits(): Unit[] {
  return COURSES.flatMap((c) => c.sections).flatMap((s) => s.units);
}

export function getLesson(id: string): Lesson | undefined {
  return allUnits()
    .flatMap((u) => u.lessons)
    .find((l) => l.id === id);
}

export function getUnitForLesson(id: string): Unit | undefined {
  return allUnits().find((u) => u.lessons.some((l) => l.id === id));
}

export function getUnit(id: string): Unit | undefined {
  return allUnits().find((u) => u.id === id);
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
  | { kind: "read"; letter: string; choices: string[] } // see a cell, pick the letter
  | { kind: "listen"; letter: string; choices: string[] } // hear dots, pick the letter
  | { kind: "wordRead"; word: string; choices: string[] } // read a braille word, pick it
  | { kind: "wordBuild"; word: string; bank: string[] } // build an English word from letter tiles
  | { kind: "sentenceBuild"; sentence: string; bank: string[] } // order a sentence from a word bank
  | { kind: "match"; pairs: string[] } // match braille cells to letters
  | { kind: "symbolRead"; label: string; spoken: string; masks: DotMask[]; choices: string[] } // numbers & punctuation
  | { kind: "type"; letter: string } // press a letter's dots
  | { kind: "numberType"; value: string } // press a digit's dots
  | { kind: "word"; word: string } // spell a word letter by letter
  | { kind: "morseLearn"; letter: string } // intro card: letter + its morse pattern
  | { kind: "morseType"; letter: string } // tap the morse code for a letter on dot 1
  | { kind: "morseRead"; letter: string; choices: string[] }; // hear pattern, pick the letter

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function uniq<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

function pickChoices(answer: string, pool: string[], count: number): string[] {
  const distractors = shuffle(uniq(pool).filter((c) => c !== answer)).slice(0, count - 1);
  return shuffle([answer, ...distractors]);
}

const FULL_ALPHABET = AZ;
const ALL_WORDS = uniq(
  CURRICULUM.flatMap((s) => s.units)
    .flatMap((u) => u.lessons)
    .flatMap((l) => l.words ?? [])
);

/** Uniform standard-lesson size; other node types are shorter/longer. */
function targetSize(nodeType: NodeType): number {
  switch (nodeType) {
    case "lesson":
      return 12;
    case "practice":
      return 10;
    case "story":
      return 8;
    case "review":
      return 14;
  }
}

/* ----- per-token exercise generators ----- */

function letterPractice(letter: string, pool: string[], rigor: Rigor, isRead: boolean): Exercise {
  if (!isRead) {
    // Write course (sighted): mostly type for motor memory; at rigor 2+ mix in visual cell recognition
    if (rigor >= 2 && Math.random() < 0.3) {
      return { kind: "read", letter, choices: pickChoices(letter, pool, 4) };
    }
    return { kind: "type", letter };
  }
  // Read course (blind): audio-only recognition — listen describes dots, read also narrates
  return Math.random() < 0.5
    ? { kind: "read", letter, choices: pickChoices(letter, pool, 4) }
    : { kind: "listen", letter, choices: pickChoices(letter, pool, 4) };
}

function letterBank(word: string, rigor: Rigor): string[] {
  const needed = uniq(word.split(""));
  const extras = shuffle(FULL_ALPHABET.filter((l) => !needed.includes(l))).slice(0, rigor);
  return shuffle([...needed, ...extras]);
}

function wordExercise(word: string, rigor: Rigor, isRead: boolean): Exercise {
  if (!isRead) {
    // Write course (sighted): tile-building or typing, both work visually
    if (rigor >= 2 && word.length <= 5 && Math.random() < 0.45) {
      return { kind: "wordBuild", word, bank: letterBank(word, rigor) };
    }
    return { kind: "word", word };
  }
  // Read course (blind): no visual tile-picking — type on board or audio MCQ
  if (rigor >= 2 && word.length <= 5 && Math.random() < 0.4) {
    return { kind: "word", word };
  }
  return { kind: "wordRead", word, choices: pickChoices(word, ALL_WORDS, 4) };
}

function wordBank(sentence: string, rigor: Rigor): string[] {
  const words = sentence.split(" ");
  const pool = uniq(ALL_WORDS.concat("the", "is", "a", "and", "you", "to", "we", "it"));
  const extras = shuffle(pool.filter((w) => !words.includes(w))).slice(0, rigor);
  return shuffle([...words, ...extras]);
}

function numberChoices(value: string): string[] {
  const set = new Set<string>([value]);
  let guard = 0;
  while (set.size < 4 && guard++ < 50) {
    const delta = Math.floor(Math.random() * 9) - 4;
    const n = String(Math.max(0, Number(value) + delta));
    set.add(n);
  }
  // Ensure four options even for tiny numbers.
  let pad = 1;
  while (set.size < 4) set.add(String(Number(value) + pad++ + 10));
  return shuffle([...set]);
}

function numberExercise(value: string, isRead: boolean): Exercise {
  if (!isRead) return { kind: "numberType", value };
  return {
    kind: "symbolRead",
    label: value,
    spoken: `the number ${value}`,
    masks: numberToMasks(value),
    choices: numberChoices(value),
  };
}

function punctExercise(name: string): Exercise {
  const mask = PUNCT_BY_NAME[name];
  const choices = pickChoices(name, ALL_PUNCT, 4);
  return { kind: "symbolRead", label: name, spoken: `a ${name}`, masks: [mask], choices };
}

function matchExercise(pool: string[]): Exercise {
  return { kind: "match", pairs: shuffle(uniq(pool)).slice(0, 4) };
}

function sentenceExercise(sentence: string, rigor: Rigor): Exercise {
  return { kind: "sentenceBuild", sentence, bank: wordBank(sentence, rigor) };
}

/* ----- assemble a lesson ----- */

/** Build the exercise sequence for a lesson, shaped by course, kind, and rigor. */
export function buildExercises(lesson: Lesson): Exercise[] {
  if (lesson.courseId === "morse") return buildMorseExercises(lesson);

  const isRead = lesson.courseId === "read";
  const rigor = lesson.rigor;
  const size = targetSize(lesson.nodeType);
  const ex: Exercise[] = [];

  // --- Numbers lesson ---
  if (lesson.numbers.length) {
    for (const value of lesson.numbers) ex.push(numberExercise(value, isRead));
    const pool = lesson.numbers;
    while (ex.length < size) ex.push(numberExercise(pool[Math.floor(Math.random() * pool.length)], isRead));
    return ex.slice(0, size);
  }

  // --- Punctuation lesson (reading-oriented; always shown as cells) ---
  if (lesson.punctuation.length) {
    for (const name of lesson.punctuation) ex.push(punctExercise(name));
    while (ex.length < size) ex.push(punctExercise(lesson.punctuation[Math.floor(Math.random() * lesson.punctuation.length)]));
    return ex.slice(0, size);
  }

  const known = uniq([...lesson.letters, ...lesson.review]);
  const pool = known.length >= 4 ? known : FULL_ALPHABET;

  // --- Intro new letters (standard lessons only) ---
  if (lesson.nodeType === "lesson") {
    for (const letter of lesson.letters) {
      ex.push({ kind: "learn", letter });
      // Blind: type the letter immediately after seeing it, then do recognition
      if (isRead) ex.push({ kind: "type", letter });
      ex.push(letterPractice(letter, pool, rigor, isRead));
    }
  }

  // --- A matching round for variety (rigor 2+) ---
  if (rigor >= 2 && known.length >= 4 && lesson.nodeType !== "story") {
    ex.push(matchExercise(known));
  }

  // --- Mixed letter review ---
  const reviewCount = lesson.nodeType === "story" ? 1 : isRead ? 3 : 3;
  for (const letter of shuffle(known).slice(0, reviewCount)) {
    ex.push(letterPractice(letter, pool, rigor, isRead));
  }

  // --- Words ---
  for (const word of shuffle(lesson.words).slice(0, 3)) {
    ex.push(wordExercise(word, rigor, isRead));
  }

  // --- Sentences (sentence builder) ---
  for (const sentence of lesson.sentences) {
    ex.push(sentenceExercise(sentence, rigor));
  }

  // --- Pad to a uniform size with mixed practice ---
  const padders: (() => Exercise)[] = [
    () => letterPractice(pool[Math.floor(Math.random() * pool.length)], pool, rigor, isRead),
  ];
  if (lesson.words.length) {
    padders.push(() => wordExercise(lesson.words[Math.floor(Math.random() * lesson.words.length)], rigor, isRead));
  }
  while (ex.length < size) {
    const make = padders[Math.floor(Math.random() * padders.length)];
    ex.push(make());
  }

  return ex.slice(0, Math.max(size, lesson.sentences.length + 2));
}

/**
 * A long, shuffled stream of quick single-tap questions for the 45-second
 * Rapid Review game — drawn from everything a unit teaches.
 */
export function buildRapidQuestions(unit: Unit, count = 60): Exercise[] {
  const letters = uniq(unit.lessons.flatMap((l) => [...l.letters, ...l.review]));
  const words = uniq(unit.lessons.flatMap((l) => l.words));
  const numbers = uniq(unit.lessons.flatMap((l) => l.numbers));
  const puncts = uniq(unit.lessons.flatMap((l) => l.punctuation));
  const letterPool = letters.length >= 4 ? letters : FULL_ALPHABET;

  const makers: (() => Exercise)[] = [];
  if (letters.length) {
    makers.push(() => {
      const letter = letterPool[Math.floor(Math.random() * letterPool.length)];
      return Math.random() < 0.5
        ? { kind: "read", letter, choices: pickChoices(letter, letterPool, 4) }
        : { kind: "listen", letter, choices: pickChoices(letter, letterPool, 4) };
    });
  }
  if (words.length) {
    makers.push(() => {
      const word = words[Math.floor(Math.random() * words.length)];
      return { kind: "wordRead", word, choices: pickChoices(word, ALL_WORDS, 4) };
    });
  }
  if (numbers.length) {
    makers.push(() => numberExercise(numbers[Math.floor(Math.random() * numbers.length)], true));
  }
  if (puncts.length) {
    makers.push(() => punctExercise(puncts[Math.floor(Math.random() * puncts.length)]));
  }
  if (!makers.length) {
    makers.push(() => {
      const letter = FULL_ALPHABET[Math.floor(Math.random() * 26)];
      return { kind: "read", letter, choices: pickChoices(letter, FULL_ALPHABET, 4) };
    });
  }

  const out: Exercise[] = [];
  for (let i = 0; i < count; i++) out.push(makers[i % makers.length]());
  return shuffle(out);
}

/**
 * Which keyboard dots are assigned to answer choices, in order.
 * Choice 1 → dot 1, choice 2 → dot 2, choice 3 → dot 4, choice 4 → dot 5.
 */
export const CHOICE_DOTS = [1, 2, 4, 5];

function choiceNarration(choices: string[], pronounce: (c: string) => string = (c) => c): string {
  return choices.map((c, i) => `dot ${CHOICE_DOTS[i]} for ${pronounce(c)}`).join(", ");
}

/** Spoken prompt for an exercise, used for the auditory UI. */
export function exercisePrompt(ex: Exercise): string {
  switch (ex.kind) {
    case "learn":
      return `New letter: ${ex.letter.toUpperCase()}. In braille, ${ex.letter.toUpperCase()} is ${describeDots(ex.letter)}.`;
    case "read":
      return `The cell shows ${describeDots(ex.letter)}. Which letter is it? Press ${choiceNarration(ex.choices, (c) => c.toUpperCase())}.`;
    case "listen":
      return `Which letter is ${describeDots(ex.letter)}? Press ${choiceNarration(ex.choices, (c) => c.toUpperCase())}.`;
    case "wordRead": {
      const cells = ex.word.split("").map((ch) => describeDots(ch)).join(", then ");
      return `Decode this word: ${cells}. What word is it? Press ${choiceNarration(ex.choices)}.`;
    }
    case "wordBuild":
      return "Read the braille word, then build it from the letter tiles.";
    case "sentenceBuild":
      return "Read the braille sentence, then tap the words in order.";
    case "match":
      return "Match each braille cell to its letter.";
    case "symbolRead": {
      const allCells = ex.masks.map((m) => describeMaskDots(m)).join(", then ");
      return `What is shown in braille? ${allCells}. Press ${choiceNarration(ex.choices)}.`;
    }
    case "type":
      return `Type the letter ${ex.letter.toUpperCase()} on your BumbleBoard.`;
    case "numberType":
      return `Type the number ${ex.value}. Numbers use the same dots as the letters A through J.`;
    case "word":
      return `Spell the word: ${ex.word}. ${ex.word.toUpperCase().split("").join(", ")}.`;
    case "morseLearn": {
      const pattern = MORSE_TABLE[ex.letter] ?? "";
      return `New letter: ${ex.letter.toUpperCase()}. In morse code, that is ${morseToSpeech(pattern)}.`;
    }
    case "morseType": {
      const pattern = MORSE_TABLE[ex.letter] ?? "";
      return `Tap the morse code for ${ex.letter.toUpperCase()} on dot 1. ${morseToSpeech(pattern)}.`;
    }
    case "morseRead": {
      const pattern = MORSE_TABLE[ex.letter] ?? "";
      return `What letter is ${morseToSpeech(pattern)}? Press ${choiceNarration(ex.choices, (c) => c.toUpperCase())}.`;
    }
  }
}
