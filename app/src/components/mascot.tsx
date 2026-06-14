/**
 * "Dotty" — the Bumble mascot. A round, bee-inspired character in black and
 * yellow whose belly wears a braille cell (the letter b, for braille).
 */
export function Mascot({ className }: { className?: string }) {
  return (
    <svg
      viewBox="42 20 315 315"
      className={className}
      aria-hidden
      focusable="false"
      style={{ backgroundColor: '#ffffff', color: '#1c1917' }}
    >
      <defs>
        <pattern
          id="dot-grid"
          x="0"
          y="0"
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="10" cy="10" r="1.5" fill="#e5e7eb" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="400" height="400" fill="url(#dot-grid)" />

      {/* Flight trail */}
      <path
        d="M 50 270 Q 100 200 150 230 T 210 200"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeDasharray="16 12 4 12"
        strokeLinecap="round"
      />

      <g transform="translate(20, 0)">
        {/* Stinger */}
        <polygon points="190,196 170,200 190,204" fill="currentColor" />
        
        {/* Body */}
        <ellipse cx="260" cy="200" rx="70" ry="50" fill="#fcd34d" />
        
        {/* Stripes */}
        <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">
          <path d="M 220 159 Q 215 200 220 241" />
          <path d="M 260 150 Q 255 200 260 250" />
          <path d="M 300 159 Q 295 200 300 241" />
        </g>
        
        {/* Eye */}
        <circle cx="310" cy="185" r="6" fill="currentColor" />
        
        {/* Wing (heart-shaped) */}
        <path
          d="M 240 156 C 200 80, 260 50, 275 130 C 290 50, 330 80, 290 156"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/**
 * A hand-drawn side-view bee, facing right — a whimsical felt-tip doodle with a
 * textured yellow body, three sketch-stripes, a single heart-shaped wireframe
 * wing, and a triangle stinger. Used on the lesson path to show the learner
 * buzzing along the trail (rotate it to point in any direction).
 */
export function BeeSide({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 72 64"
      className={className}
      aria-hidden
      focusable="false"
    >
      {/* arrowhead stinger at the tail */}
      <path d="M19 37 L7 42 L19 47 L15.5 42 Z" fill="#1c1917" />
      {/* textured yellow body — fill spills just past the inked outline */}
      <ellipse cx="41" cy="43" rx="23" ry="15.5" fill="#f5cb45" />
      <ellipse
        cx="40"
        cy="42"
        rx="22"
        ry="15"
        fill="none"
        stroke="#1c1917"
        strokeWidth="1.6"
      />
      {/* three sketch-stripes — scribbled double strokes, densest in the middle */}
      <g
        fill="none"
        stroke="#1c1917"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M30 27C28 34 28 48 30 55C33 50 33 36 32 28" />
        <path d="M40 26C38 33 38 49 41 56C44 50 43 36 42 27C40 33 41 46 43 54" />
        <path d="M50 28C48 35 48 49 50 55C53 50 52 37 51 29" />
      </g>
      {/* little outlined eye */}
      <ellipse
        cx="58"
        cy="39"
        rx="2"
        ry="2.6"
        fill="#ffffff"
        stroke="#1c1917"
        strokeWidth="1.2"
      />
      {/* open heart-shaped wireframe wing with tails trailing down to the back */}
      <g
        fill="none"
        stroke="#1c1917"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M30 32C23 15 31 5 40 13C42 16 41 20 41 24" />
        <path d="M41 24C41 16 48 5 54 9C61 13 57 27 51 31" />
        <path d="M40 23C37 17 33 13 31 18" />
      </g>
    </svg>
  );
}
