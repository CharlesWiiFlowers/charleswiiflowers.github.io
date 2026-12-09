import { useEffect, useState } from "react";
import PixelSprite from "../PixelSprite";
import type { AmbientProps } from "../types";

/* The Santa hat: a tiny pixel-art hat that drifts through the viewport.
   Its first click offers the Christmas minigame. */

const GAME_URL = "https://charleswiiflowers.github.io/SantaSleighRush/";

/* 16 x 14 pixel-art Santa hat: red cone flopping right, white pompom and
   fur brim. One character per pixel; "." is transparent. */
const HAT_PIXELS: readonly string[] = [
  "...........oooo.",
  "..........owwwwo",
  "........ooowwggo",
  "......oorRoowggo",
  ".....orRRrdooo..",
  "....orRRrrrdo...",
  "....orRrrrrdo...",
  "...orRrrrrrrdo..",
  "...orRrrrrrrdo..",
  "..orRrrrrrrrrdo.",
  ".owwwwwwwwwwwwwo",
  "owwwwwwwwwwwwggo",
  "owgwwwwwwwwggwgo",
  ".ooooooooooooooo",
];

const HAT_COLORS: Record<string, string> = {
  o: "#3a0d0d", // outline
  r: "#d32f2f", // red felt
  R: "#ef6b63", // red highlight
  d: "#9a1b1b", // red shade
  w: "#ffffff", // fur
  g: "#d5dde6", // fur shade
};

function SantaHatObject({ open, onToggle, popoverId, scopeRef, popoverRef }: AmbientProps) {
  // One-shot fade-in entrance, same as the other ambient objects.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setShown(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  return (
    <div className="ambient-object__scope" ref={scopeRef}>
      <button
        type="button"
        className="ambient-object__trigger"
        style={{ opacity: shown ? 1 : 0, transition: "opacity 0.4s ease" }}
        aria-label="Discover the Christmas easter egg"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={onToggle}
      >
        <PixelSprite
          className="ambient-object__art"
          pixels={HAT_PIXELS}
          palette={HAT_COLORS}
          width={64}
          height={56}
        />
      </button>
      {open && (
        <div
          className="ambient-object__popover"
          id={popoverId}
          role="dialog"
          aria-label="Christmas easter egg"
          ref={popoverRef}
        >
          <p className="ambient-object__popover-text">¡Jo, jo, jo! 🎅</p>
          <a
            className="ambient-object__popover-action"
            href={GAME_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Jugar el minijuego navideño (opens in a new tab)"
          >
            Jugar minijuego ↗
          </a>
        </div>
      )}
    </div>
  );
}

export default SantaHatObject;
