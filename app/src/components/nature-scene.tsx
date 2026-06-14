/**
 * Larger animated nature vignettes that sit in the empty gap beside the lesson
 * path — bees, flowers, a hive, a butterfly, the sun. Felt-tip doodle style,
 * matching the Bumble mascot. Decorative only (aria-hidden).
 */

const INK = "#1c1917";

function FlowerPatch({ className }: { className?: string }) {
  const stem = (x: number) => (
    <path d={`M${x} 96 C${x - 4} 78 ${x + 4} 64 ${x} 48`} fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
  );
  const bloom = (x: number, y: number, fill: string) => (
    <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
      <circle cx={x} cy={y - 9} r="6" fill={fill} />
      <circle cx={x - 9} cy={y} r="6" fill={fill} />
      <circle cx={x + 9} cy={y} r="6" fill={fill} />
      <circle cx={x - 5} cy={y + 8} r="6" fill={fill} />
      <circle cx={x + 5} cy={y + 8} r="6" fill={fill} />
      <circle cx={x} cy={y} r="5" fill="#ffc800" />
    </g>
  );
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden focusable="false">
      {stem(28)}
      {stem(50)}
      {stem(72)}
      <path d="M50 76 C58 72 64 66 66 58" fill="#58cc02" stroke={INK} strokeWidth="1.4" />
      <path d="M28 80 C20 76 16 70 15 62" fill="#58cc02" stroke={INK} strokeWidth="1.4" />
      <g className="doodle-sway" style={{ transformOrigin: "28px 96px" }}>{bloom(28, 44, "#ff86d0")}</g>
      <g className="doodle-sway" style={{ transformOrigin: "50px 96px", animationDelay: "0.6s" }}>{bloom(50, 40, "#ce82ff")}</g>
      <g className="doodle-sway" style={{ transformOrigin: "72px 96px", animationDelay: "1.1s" }}>{bloom(72, 46, "#1cb0f6")}</g>
    </svg>
  );
}

function Beehive({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden focusable="false">
      {/* branch */}
      <path d="M14 20 H72" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <path d="M50 20 V30" stroke={INK} strokeWidth="2" />
      {/* hive body */}
      <g stroke={INK} strokeWidth="1.8" fill="#ffc800">
        <ellipse cx="50" cy="40" rx="20" ry="11" />
        <ellipse cx="50" cy="52" rx="24" ry="13" fill="#ffd84d" />
        <ellipse cx="50" cy="66" rx="22" ry="13" />
        <ellipse cx="50" cy="79" rx="17" ry="11" fill="#ffd84d" />
      </g>
      {/* entrance */}
      <ellipse cx="50" cy="74" rx="5" ry="6" fill={INK} />
      {/* a little bee orbiting */}
      <g className="orbit" style={{ transformOrigin: "50px 55px" }}>
        <g transform="translate(78 40)">
          <ellipse cx="0" cy="0" rx="5" ry="3.5" fill="#ffc800" stroke={INK} strokeWidth="1" />
          <path d="M-2 -3 V3 M1 -3 V3" stroke={INK} strokeWidth="1" />
          <path d="M-1 -3 C-4 -8 2 -8 1 -3" fill="none" stroke={INK} strokeWidth="1" />
        </g>
      </g>
    </svg>
  );
}

function FlyingBee({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 110 90" className={`doodle-float ${className ?? ""}`} aria-hidden focusable="false">
      {/* dashed flight trail */}
      <path d="M6 80 C30 70 26 52 44 50" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
      {/* stinger */}
      <path d="M50 44 L40 49 L50 54 L47 49 Z" fill={INK} />
      {/* body */}
      <ellipse cx="70" cy="49" rx="22" ry="15" fill="#f5cb45" />
      <ellipse cx="70" cy="49" rx="22" ry="15" fill="none" stroke={INK} strokeWidth="1.8" />
      <g stroke={INK} strokeWidth="1.6" strokeLinecap="round">
        <path d="M60 35 V63" />
        <path d="M71 33 V65" />
        <path d="M82 36 V62" />
      </g>
      <circle cx="88" cy="46" r="2" fill={INK} />
      {/* flapping wings */}
      <g className="wing-flap" style={{ transformOrigin: "66px 34px" }}>
        <path d="M60 36 C50 18 70 14 72 32" fill="#ffffff" fillOpacity="0.85" stroke={INK} strokeWidth="1.6" />
      </g>
      <g className="wing-flap" style={{ transformOrigin: "76px 34px", animationDelay: "0.1s" }}>
        <path d="M74 32 C78 14 96 20 84 38" fill="#ffffff" fillOpacity="0.85" stroke={INK} strokeWidth="1.6" />
      </g>
    </svg>
  );
}

function Butterfly({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`doodle-float ${className ?? ""}`} aria-hidden focusable="false">
      {/* body */}
      <ellipse cx="50" cy="52" rx="3" ry="18" fill={INK} />
      <path d="M50 36 C48 30 46 28 44 27 M50 36 C52 30 54 28 56 27" stroke={INK} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      {/* left wings */}
      <g className="wing-flap" style={{ transformOrigin: "50px 52px" }}>
        <path d="M48 46 C28 28 18 44 30 50 C18 56 30 70 48 58 Z" fill="#ce82ff" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      {/* right wings */}
      <g className="wing-flap-rev" style={{ transformOrigin: "52px 52px" }}>
        <path d="M52 46 C72 28 82 44 70 50 C82 56 70 70 52 58 Z" fill="#ff86d0" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

function Sun({ className }: { className?: string }) {
  // Round to a fixed precision so the float-to-string serialization is identical
  // on the server and client — otherwise the raw coords trip a hydration mismatch.
  const r = (n: number) => Math.round(n * 1000) / 1000;
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    const x1 = r(50 + Math.cos(a) * 30);
    const y1 = r(50 + Math.sin(a) * 30);
    const x2 = r(50 + Math.cos(a) * 42);
    const y2 = r(50 + Math.sin(a) * 42);
    return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth="2" strokeLinecap="round" />;
  });
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden focusable="false">
      <g className="doodle-spin-slow" style={{ transformOrigin: "50px 50px" }}>{rays}</g>
      <circle cx="50" cy="50" r="24" fill="#ffd60a" stroke={INK} strokeWidth="2" />
      <circle cx="42" cy="47" r="2.2" fill={INK} />
      <circle cx="58" cy="47" r="2.2" fill={INK} />
      <path d="M42 57 C46 62 54 62 58 57" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const SCENES = [FlowerPatch, FlyingBee, Beehive, Butterfly, Sun];

/** Deterministic pick by index so SSR/CSR agree. */
export function NatureScene({ index, className }: { index: number; className?: string }) {
  const Scene = SCENES[index % SCENES.length];
  return <Scene className={className} />;
}
