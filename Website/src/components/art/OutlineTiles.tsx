import type { CSSProperties } from "react";

type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
type Cell = readonly [col: number, row: number];
type Vars = CSSProperties & Record<`--${string}`, string>;

export type OutlineTilesProps = {
  /** Filled cells of the cluster as [col, row]; leave gaps for the sparse "pixel" look. */
  cells: ReadonlyArray<Cell>;
  /** Tile edge, any CSS length (clamp() welcome). */
  tile?: string;
  /** Space between tiles, any CSS length. */
  gap?: string;
  /** Pin the cluster to a corner of the nearest positioned ancestor. Omit to place it yourself via className. */
  anchor?: Corner;
  /** Inset from the anchored corner, horizontally and vertically (CSS lengths; negative bleeds off the edge). */
  offsetX?: string;
  offsetY?: string;
  /** "paper": white outline tiles for white sections. "glass": translucent tiles for pastel panels. */
  variant?: "paper" | "glass";
  /** Slow opacity blink (ax-blink). */
  blink?: boolean;
  /** Shifts the blink phases so neighbouring clusters do not pulse in sync. */
  seed?: number;
  /** Extra classes, e.g. "hidden lg:block". */
  className?: string;
};

const DURATIONS = [5, 6, 7, 5.5, 6.5];
const DELAYS = [0.8, 2.3, 4.6, 1.5, 5.1, 3.4, 2.9, 4.1];

const VARIANT = {
  paper: "outline-tile",
  glass: "border border-white/80 bg-white/30 shadow-[inset_0_1px_rgb(255_255_255/0.55),0_10px_24px_-18px_rgb(46_52_98/0.35)]",
} as const;

/** Decorative cluster of rounded "pixel" tiles that blink in and out of phase. */
export function OutlineTiles({
  cells,
  tile = "clamp(56px, 4.6vw, 72px)",
  gap = "10px",
  anchor,
  offsetX = "0px",
  offsetY = "0px",
  variant = "paper",
  blink = true,
  seed = 0,
  className = "",
}: OutlineTilesProps) {
  if (cells.length === 0) return null;
  const cols = Math.max(...cells.map(([c]) => c)) + 1;
  const rows = Math.max(...cells.map(([, r]) => r)) + 1;

  const style: Vars = {
    "--tile": tile,
    "--tile-gap": gap,
    width: `calc(${cols} * var(--tile) + ${cols - 1} * var(--tile-gap))`,
    height: `calc(${rows} * var(--tile) + ${rows - 1} * var(--tile-gap))`,
  };
  if (anchor) {
    const [v, h] = anchor.split("-") as ["top" | "bottom", "left" | "right"];
    style[v] = offsetY;
    style[h] = offsetX;
  }

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none ${anchor ? "absolute" : "relative"} ${className}`}
      style={style}
    >
      {cells.map(([c, r], i) => {
        const k = i + seed;
        return (
          <span
            key={`${c}-${r}`}
            className={`absolute ${VARIANT[variant]}`}
            style={{
              left: `calc(${c} * (var(--tile) + var(--tile-gap)))`,
              top: `calc(${r} * (var(--tile) + var(--tile-gap)))`,
              width: "var(--tile)",
              height: "var(--tile)",
              borderRadius: "calc(var(--tile) * 0.17)",
              animation: blink
                ? `ax-blink ${DURATIONS[k % DURATIONS.length]}s ease-in-out -${DELAYS[(k * 3) % DELAYS.length]}s infinite`
                : undefined,
            }}
          />
        );
      })}
    </div>
  );
}
