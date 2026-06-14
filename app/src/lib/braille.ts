/**
 * Core braille engine — Grade 1 (uncontracted) braille.
 *
 * A cell is represented as a 6-bit mask where bit (n-1) corresponds to dot n:
 *
 *   1 • • 4
 *   2 • • 5
 *   3 • • 6
 */

export type DotMask = number;

/** Convert a list of dot numbers (1-6) to a bitmask. */
export function dots(...nums: number[]): DotMask {
  return nums.reduce((mask, n) => mask | (1 << (n - 1)), 0);
}

/** Which dot numbers (1-6) are raised in a mask. */
export function maskToDots(mask: DotMask): number[] {
  return [1, 2, 3, 4, 5, 6].filter((n) => mask & (1 << (n - 1)));
}

export const LETTER_TO_MASK: Record<string, DotMask> = {
  a: dots(1),
  b: dots(1, 2),
  c: dots(1, 4),
  d: dots(1, 4, 5),
  e: dots(1, 5),
  f: dots(1, 2, 4),
  g: dots(1, 2, 4, 5),
  h: dots(1, 2, 5),
  i: dots(2, 4),
  j: dots(2, 4, 5),
  k: dots(1, 3),
  l: dots(1, 2, 3),
  m: dots(1, 3, 4),
  n: dots(1, 3, 4, 5),
  o: dots(1, 3, 5),
  p: dots(1, 2, 3, 4),
  q: dots(1, 2, 3, 4, 5),
  r: dots(1, 2, 3, 5),
  s: dots(2, 3, 4),
  t: dots(2, 3, 4, 5),
  u: dots(1, 3, 6),
  v: dots(1, 2, 3, 6),
  w: dots(2, 4, 5, 6),
  x: dots(1, 3, 4, 6),
  y: dots(1, 3, 4, 5, 6),
  z: dots(1, 3, 5, 6),
};

export const MASK_TO_LETTER: Record<DotMask, string> = Object.fromEntries(
  Object.entries(LETTER_TO_MASK).map(([ch, mask]) => [mask, ch])
);

export function letterToMask(ch: string): DotMask | undefined {
  return LETTER_TO_MASK[ch.toLowerCase()];
}

export function maskToLetter(mask: DotMask): string | undefined {
  return MASK_TO_LETTER[mask];
}

/** Human/speech-friendly description of a mask's dots, e.g. "dots 1 and 2". */
export function describeMaskDots(mask: DotMask): string {
  const ds = maskToDots(mask);
  if (ds.length === 0) return "no dots";
  if (ds.length === 1) return `dot ${ds[0]}`;
  return `dots ${ds.slice(0, -1).join(", ")} and ${ds[ds.length - 1]}`;
}

/** Human/speech-friendly description of a letter's dots, e.g. "dots 1 and 2". */
export function describeDots(ch: string): string {
  const mask = letterToMask(ch);
  if (mask === undefined) return "";
  return describeMaskDots(mask);
}

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

/** Grade 1 number sign (⠼, dots 3-4-5-6). Precedes a run of digits. */
export const NUMBER_SIGN: DotMask = dots(3, 4, 5, 6);

/** Digits reuse the dot patterns of letters a–j (1→a … 9→i, 0→j). */
export const DIGIT_TO_LETTER: Record<string, string> = {
  "1": "a", "2": "b", "3": "c", "4": "d", "5": "e",
  "6": "f", "7": "g", "8": "h", "9": "i", "0": "j",
};

export function digitToMask(d: string): DotMask {
  return LETTER_TO_MASK[DIGIT_TO_LETTER[d]] ?? 0;
}

/** Braille cells for a number: a number sign followed by each digit. */
export function numberToMasks(value: string): DotMask[] {
  return [NUMBER_SIGN, ...value.split("").map(digitToMask)];
}

/* ------------------------------------------------------------------ */
/* Punctuation                                                          */
/* ------------------------------------------------------------------ */

export interface Punctuation {
  char: string;
  name: string;
  mask: DotMask;
}

export const PUNCTUATION: Punctuation[] = [
  { char: ",", name: "comma", mask: dots(2) },
  { char: ";", name: "semicolon", mask: dots(2, 3) },
  { char: ":", name: "colon", mask: dots(2, 5) },
  { char: ".", name: "period", mask: dots(2, 5, 6) },
  { char: "!", name: "exclamation mark", mask: dots(2, 3, 5) },
  { char: "?", name: "question mark", mask: dots(2, 3, 6) },
  { char: "'", name: "apostrophe", mask: dots(3) },
  { char: "-", name: "hyphen", mask: dots(3, 6) },
];

export const PUNCT_BY_NAME: Record<string, DotMask> = Object.fromEntries(
  PUNCTUATION.map((p) => [p.name, p.mask])
);

/** Unicode braille glyph for a mask (U+2800 block uses the same bit layout). */
export function maskToUnicode(mask: DotMask): string {
  return String.fromCodePoint(0x2800 + mask);
}
