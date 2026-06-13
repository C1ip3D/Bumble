/**
 * "Dotty" — the BrailleKeys mascot. A round, Duo-inspired character whose
 * belly wears a braille cell (the letter b, for braille).
 */
export function Mascot({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      aria-hidden
      focusable="false"
    >
      {/* feet */}
      <ellipse cx="36" cy="94" rx="9" ry="5" fill="#ff9600" />
      <ellipse cx="64" cy="94" rx="9" ry="5" fill="#ff9600" />
      {/* body */}
      <circle cx="50" cy="50" r="44" fill="#58cc02" />
      {/* belly */}
      <ellipse cx="50" cy="68" rx="25" ry="21" fill="#89e219" />
      {/* braille cell on belly (letter b: dots 1 and 2) */}
      <circle cx="43" cy="61" r="4.5" fill="#ffffff" />
      <circle cx="43" cy="72" r="4.5" fill="#ffffff" />
      <circle cx="43" cy="83" r="4.5" fill="#46a302" />
      <circle cx="57" cy="61" r="4.5" fill="#46a302" />
      <circle cx="57" cy="72" r="4.5" fill="#46a302" />
      <circle cx="57" cy="83" r="4.5" fill="#46a302" />
      {/* eyes */}
      <circle cx="34" cy="37" r="13" fill="#ffffff" />
      <circle cx="66" cy="37" r="13" fill="#ffffff" />
      <circle cx="37" cy="39" r="5.5" fill="#4b4b4b" />
      <circle cx="63" cy="39" r="5.5" fill="#4b4b4b" />
      <circle cx="38.8" cy="37.2" r="1.8" fill="#ffffff" />
      <circle cx="64.8" cy="37.2" r="1.8" fill="#ffffff" />
      {/* beak */}
      <path
        d="M44 50 Q50 44 56 50 Q53 58 50 58 Q47 58 44 50 Z"
        fill="#ff9600"
      />
    </svg>
  );
}
