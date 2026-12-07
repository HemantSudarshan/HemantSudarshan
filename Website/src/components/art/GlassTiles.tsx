import type { CSSProperties } from "react";

/*
 * Frosted "pixel" tiles that sit on top of an illustration. Every cluster is a sparse
 * grid: "glass" cells blur whatever is behind them (.glass-tile) and breathe out of
 * phase, "ghost" cells are just a faint outline that hints at the grid.
 * Tiles pop in one by one (ax-pop with an overshoot), then keep breathing (ax-breathe).
 */

const EASE_POP = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const BREATHE_OFFSETS = [0, -2.3, -4.6, -6.9];

export type TileCell = readonly [col: number, row: number, kind: "glass" | "ghost"];

type GlassTileClusterProps = {
  cells: readonly TileCell[];
  /** CSS length for one tile, e.g. "clamp(38px, 5.5vw, 80px)". */
  tile: string;
  /** Gap between tiles. Default 3px. */
  gap?: string;
  /** Delay before the first tile pops, in ms. */
  start?: number;
  /** Delay between tiles, in ms. */
  stagger?: number;
  /** Positioning classes (the cluster is absolutely positioned). */
  className?: string;
  style?: CSSProperties;
};

/** One sparse cluster of glass pixel tiles. Decorative. */
export function GlassTileCluster({
  cells,
  tile,
  gap = "3px",
  start = 1100,
  stagger = 110,
  className = "",
  style,
}: GlassTileClusterProps) {
  const cols = Math.max(...cells.map((c) => c[0])) + 1;
  const rows = Math.max(...cells.map((c) => c[1])) + 1;
  const step = "(var(--tile) + var(--tile-gap))";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute ${className}`}
      style={
        {
          "--tile": tile,
          "--tile-gap": gap,
          width: `calc(${cols} * ${step} - var(--tile-gap))`,
          height: `calc(${rows} * ${step} - var(--tile-gap))`,
          ...style,
        } as CSSProperties
      }
    >
      {cells.map(([col, row, kind], i) => (
        <span
          key={`${col}-${row}`}
          className="absolute block motion-reduce:animate-none!"
          style={{
            left: `calc(${col} * ${step})`,
            top: `calc(${row} * ${step})`,
            width: "var(--tile)",
            height: "var(--tile)",
            borderRadius: "calc(var(--tile) * 0.17)",
            animation: `ax-pop 0.75s ${EASE_POP} ${start + i * stagger}ms both`,
          }}
        >
          {kind === "glass" ? (
            <span
              className="glass-tile absolute inset-0 block rounded-[inherit] motion-reduce:animate-none!"
              style={{ animation: `ax-breathe 7s ease-in-out ${BREATHE_OFFSETS[i % 4]}s infinite` }}
            />
          ) : (
            <span className="absolute inset-0 block rounded-[inherit] border border-white/45 bg-white/[0.04]" />
          )}
        </span>
      ))}
    </div>
  );
}

const LEFT: TileCell[] = [
  [2, 0, "glass"],
  [0, 0, "ghost"],
  [0, 1, "glass"],
  [2, 1, "glass"],
  [3, 1, "ghost"],
  [1, 2, "glass"],
  [2, 2, "ghost"],
];

const CENTRE: TileCell[] = [
  [1, 0, "ghost"],
  [2, 0, "glass"],
  [0, 1, "ghost"],
  [1, 1, "glass"],
  [1, 2, "ghost"],
];

const RIGHT: TileCell[] = [
  [3, 0, "ghost"],
  [1, 1, "glass"],
  [2, 1, "ghost"],
  [2, 2, "glass"],
  [3, 2, "glass"],
  [0, 3, "glass"],
  [3, 3, "ghost"],
  [1, 4, "glass"],
  [2, 4, "ghost"],
];

/**
 * The hero's three tile clusters: bottom-left, a small centre cluster (hidden on phones)
 * and a tall one bleeding off the right edge. They drift down a little as the hero
 * scrolls away (reads --hero-progress from an ancestor).
 */
export function GlassTiles() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 will-change-transform"
      style={{ translate: "0 calc(var(--hero-progress, 0) * 70px)" }}
    >
      <GlassTileCluster
        cells={LEFT}
        tile="clamp(38px, 5.5vw, 80px)"
        start={1100}
        className="bottom-[8%] left-[3%] sm:bottom-[11%] sm:left-[4%]"
      />
      <GlassTileCluster
        cells={CENTRE}
        tile="clamp(24px, 3.1vw, 46px)"
        start={1350}
        className="bottom-[13%] left-[45%] hidden sm:block"
      />
      <GlassTileCluster
        cells={RIGHT}
        tile="clamp(42px, 6.4vw, 96px)"
        start={1600}
        className="-right-[3%] bottom-[7%]"
      />
    </div>
  );
}
