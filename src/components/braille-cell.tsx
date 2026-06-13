"use client";

import { maskToDots, type DotMask } from "@/lib/braille";
import { cn } from "@/lib/utils";

interface BrailleCellProps {
  mask: DotMask;
  /** Pixel size of one dot. */
  dotSize?: number;
  /** When set, dots are tappable buttons that toggle. */
  onChange?: (mask: DotMask) => void;
  label?: string;
  className?: string;
}

/**
 * Visual braille cell. Dots are laid out in the standard arrangement:
 *   1 4
 *   2 5
 *   3 6
 */
export function BrailleCell({
  mask,
  dotSize = 28,
  onChange,
  label,
  className,
}: BrailleCellProps) {
  const interactive = !!onChange;
  const activeDots = maskToDots(mask);

  // Render order is row-major: 1,4 / 2,5 / 3,6
  const renderOrder = [1, 4, 2, 5, 3, 6];

  return (
    <div
      role={interactive ? "group" : "img"}
      aria-label={
        label ??
        (activeDots.length
          ? `Braille cell with dots ${activeDots.join(", ")} raised`
          : "Empty braille cell")
      }
      className={cn(
        "inline-grid grid-cols-2 place-items-center rounded-2xl border-2 border-border bg-card p-4",
        className
      )}
      style={{ gap: dotSize * 0.45 }}
    >
      {renderOrder.map((dot) => {
        const raised = (mask & (1 << (dot - 1))) !== 0;
        const dotStyle = { width: dotSize, height: dotSize };
        const dotClass = cn(
          "rounded-full border-2 transition-all",
          raised
            ? "scale-110 border-primary bg-primary shadow-md"
            : "border-muted-foreground/40 bg-muted"
        );
        if (!interactive) {
          return <div key={dot} className={dotClass} style={dotStyle} />;
        }
        return (
          <button
            key={dot}
            type="button"
            aria-label={`Dot ${dot}`}
            aria-pressed={raised}
            onClick={() => onChange!(mask ^ (1 << (dot - 1)))}
            className={cn(
              dotClass,
              "cursor-pointer focus-visible:ring-4 focus-visible:ring-ring focus-visible:outline-none"
            )}
            style={dotStyle}
          />
        );
      })}
    </div>
  );
}
