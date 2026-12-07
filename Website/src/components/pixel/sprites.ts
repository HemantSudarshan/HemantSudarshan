/**
 * Procedural pixel sprites for the PixelStory stage.
 *
 * Every sprite is generated from shape maths (discs, ramps, lines, a tiny bitmap font) on a
 * 56 x 44 cell grid, centred, and auto-outlined: any empty cell that touches a filled cell
 * (8-neighbour) becomes an outline cell. No image assets.
 *
 * A sprite is a Uint8Array of palette indices, row-major (index = row * GRID_COLS + col).
 * Index 0 is empty and index 1 is the outline.
 */

export const GRID_COLS = 56;
export const GRID_ROWS = 44;
/** Empty cells around the grid on every side, so displaced pixels can fly outside it. */
export const GRID_PAD = 32;

export const OUTLINE = 1;

/** Shared palette. Warm tones that sit on the #f5f4f0 paper, plus the site's moss greens. */
export const PALETTE: readonly string[] = [
  "transparent", // 0 empty
  "#141109", // 1 outline (near-black)
  "#e0612f", // 2 orange
  "#f39a5f", // 3 orange light
  "#b4471f", // 4 orange dark
  "#f7f1e3", // 5 cream
  "#22305f", // 6 navy
  "#3f8f94", // 7 teal
  "#8fcfca", // 8 teal light
  "#f2c744", // 9 yellow
  "#fbe8a6", // 10 yellow light
  "#d99a2b", // 11 amber
  "#8b877b", // 12 grey
  "#c8c3b4", // 13 grey light
  "#d4503f", // 14 red
  "#3f5a12", // 15 moss
  "#b9c95a", // 16 meadow
  "#7f8fd6", // 17 periwinkle
];

const ORANGE = 2;
const ORANGE_LIGHT = 3;
const ORANGE_DARK = 4;
const CREAM = 5;
const NAVY = 6;
const TEAL = 7;
const TEAL_LIGHT = 8;
const YELLOW = 9;
const YELLOW_LIGHT = 10;
const AMBER = 11;
const GREY = 12;
const GREY_LIGHT = 13;
const RED = 14;
const MOSS = 15;
const MEADOW = 16;
const PERIWINKLE = 17;

export type Sprite = {
  name: string;
  /** GRID_COLS * GRID_ROWS palette indices. */
  cells: Uint8Array;
};

/* ------------------------------------------------------------------ */
/* Painter: a slightly larger working canvas in grid coordinates.      */
/* Predicates are evaluated at cell centres (x + 0.5, y + 0.5).        */
/* ------------------------------------------------------------------ */

const MARGIN = 8;
const WW = GRID_COLS + MARGIN * 2;
const WH = GRID_ROWS + MARGIN * 2;

type Pred = (x: number, y: number) => boolean;

type Painter = {
  px: Uint8Array;
  get: (col: number, row: number) => number;
  set: (col: number, row: number, color: number) => void;
  /** Paint every cell whose centre satisfies `pred`. */
  fill: (pred: Pred, color: number) => void;
  /** Recolour already-filled cells whose centre satisfies `pred`. */
  tint: (pred: (x: number, y: number, color: number) => boolean, color: number) => void;
  /** A 1-cell line between two points (in continuous grid coordinates). */
  line: (x0: number, y0: number, x1: number, y1: number, color: number) => void;
  /** A ray from (cx, cy) at `deg` degrees, between radii r0 and r1. */
  ray: (cx: number, cy: number, deg: number, r0: number, r1: number, color: number) => void;
};

function createPainter(): Painter {
  const px = new Uint8Array(WW * WH);
  const idx = (col: number, row: number) => {
    const i = col + MARGIN;
    const j = row + MARGIN;
    return i >= 0 && j >= 0 && i < WW && j < WH ? j * WW + i : -1;
  };
  const get = (col: number, row: number) => {
    const k = idx(col, row);
    return k < 0 ? 0 : px[k];
  };
  const set = (col: number, row: number, color: number) => {
    const k = idx(col, row);
    if (k >= 0) px[k] = color;
  };
  const fill = (pred: Pred, color: number) => {
    for (let j = 0; j < WH; j++) {
      for (let i = 0; i < WW; i++) {
        if (pred(i - MARGIN + 0.5, j - MARGIN + 0.5)) px[j * WW + i] = color;
      }
    }
  };
  const tint = (pred: (x: number, y: number, color: number) => boolean, color: number) => {
    for (let j = 0; j < WH; j++) {
      for (let i = 0; i < WW; i++) {
        const c = px[j * WW + i];
        if (c && pred(i - MARGIN + 0.5, j - MARGIN + 0.5, c)) px[j * WW + i] = color;
      }
    }
  };
  const line = (x0: number, y0: number, x1: number, y1: number, color: number) => {
    const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 4) + 1;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      set(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t), color);
    }
  };
  const ray = (cx: number, cy: number, deg: number, r0: number, r1: number, color: number) => {
    const a = (deg * Math.PI) / 180;
    line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, color);
  };
  return { px, get, set, fill, tint, line, ray };
}

/** One-cell bevel: filled cells of `color` facing up/left get `light`, facing down/right get `dark`. */
function bevel(p: Painter, color: number, light: number, dark: number) {
  const snap = p.px.slice();
  const filled = (col: number, row: number) => {
    const i = col + MARGIN;
    const j = row + MARGIN;
    return i >= 0 && j >= 0 && i < WW && j < WH && snap[j * WW + i] !== 0;
  };
  for (let row = -MARGIN; row < GRID_ROWS + MARGIN; row++) {
    for (let col = -MARGIN; col < GRID_COLS + MARGIN; col++) {
      if (p.get(col, row) !== color) continue;
      if (dark && (!filled(col + 1, row) || !filled(col, row + 1))) p.set(col, row, dark);
      else if (light && (!filled(col - 1, row) || !filled(col, row - 1))) p.set(col, row, light);
    }
  }
}

type Bounds = { minI: number; maxI: number; minJ: number; maxJ: number };

function bounds(p: Painter): Bounds {
  const b = { minI: WW, maxI: -1, minJ: WH, maxJ: -1 };
  for (let j = 0; j < WH; j++) {
    for (let i = 0; i < WW; i++) {
      if (!p.px[j * WW + i]) continue;
      if (i < b.minI) b.minI = i;
      if (i > b.maxI) b.maxI = i;
      if (j < b.minJ) b.minJ = j;
      if (j > b.maxJ) b.maxJ = j;
    }
  }
  return b;
}

/**
 * Centre the painted shape on the grid, crop to GRID_COLS x GRID_ROWS and add the outline.
 * `focus` (optional) is the bounds of the main subject: the centre is split between it and the full shape so
 * loose details (fragments, sparks) do not drag the subject off-centre.
 */
function finalize(p: Painter, focus?: Bounds): Uint8Array {
  const { minI, maxI, minJ, maxJ } = bounds(p);
  const out = new Uint8Array(GRID_COLS * GRID_ROWS);
  if (maxI < 0) return out;

  // Shift so the bounding box centre lands on the grid centre.
  let ci = (minI + maxI + 1) / 2;
  let cj = (minJ + maxJ + 1) / 2;
  if (focus && focus.maxI >= 0) {
    ci = (ci + (focus.minI + focus.maxI + 1) / 2) / 2;
    cj = (cj + (focus.minJ + focus.maxJ + 1) / 2) / 2;
  }
  const dx = Math.round(GRID_COLS / 2 - ci);
  const dy = Math.round(GRID_ROWS / 2 - cj);
  for (let j = minJ; j <= maxJ; j++) {
    for (let i = minI; i <= maxI; i++) {
      const c = p.px[j * WW + i];
      if (!c) continue;
      const col = i + dx;
      const row = j + dy;
      // Keep a 1-cell ring free for the outline.
      if (col < 1 || row < 1 || col > GRID_COLS - 2 || row > GRID_ROWS - 2) continue;
      out[row * GRID_COLS + col] = c;
    }
  }

  // Auto-outline: empty cells with any filled 8-neighbour.
  const outlined = out.slice();
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      if (out[row * GRID_COLS + col]) continue;
      let touch = false;
      for (let oy = -1; oy <= 1 && !touch; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const r = row + oy;
          const c = col + ox;
          if (r < 0 || c < 0 || r >= GRID_ROWS || c >= GRID_COLS) continue;
          if (out[r * GRID_COLS + c] > OUTLINE) {
            touch = true;
            break;
          }
        }
      }
      if (touch) outlined[row * GRID_COLS + col] = OUTLINE;
    }
  }
  return outlined;
}

const sq = (v: number) => v * v;

/* ------------------------------------------------------------------ */
/* 01  Break it down: a jigsaw piece shedding small fragments.         */
/* ------------------------------------------------------------------ */
function puzzlePiece(): Uint8Array {
  const p = createPainter();
  // Body 22 x 22 centred on (26, 24); tabs on top and right, blanks on left and bottom.
  const body: Pred = (x, y) => x > 15 && x < 37 && y > 13 && y < 35;
  const topTab: Pred = (x, y) =>
    sq(x - 26) + sq(y - 9.2) <= sq(4.2) || (Math.abs(x - 26) <= 2.1 && y >= 9.2 && y < 14);
  const rightTab: Pred = (x, y) =>
    sq(x - 40.8) + sq(y - 24) <= sq(4.2) || (Math.abs(y - 24) <= 2.1 && x > 36 && x <= 40.8);
  const leftBlank: Pred = (x, y) =>
    sq(x - 19.6) + sq(y - 24) <= sq(3.7) || (Math.abs(y - 24) <= 1.9 && x < 19.6);
  const bottomBlank: Pred = (x, y) =>
    sq(x - 26) + sq(y - 30.4) <= sq(3.7) || (Math.abs(x - 26) <= 1.9 && y > 30.4);

  p.fill((x, y) => (body(x, y) || topTab(x, y) || rightTab(x, y)) && !leftBlank(x, y) && !bottomBlank(x, y), ORANGE);
  bevel(p, ORANGE, ORANGE_LIGHT, ORANGE_DARK);

  // Glint on the top-left of the body.
  p.set(18, 16, CREAM);
  p.set(19, 16, CREAM);
  p.set(20, 16, CREAM);
  p.set(18, 17, CREAM);
  p.set(18, 18, CREAM);

  const piece = bounds(p);

  // Fragments breaking away from the bottom-right corner, shrinking as they go.
  p.fill((x, y) => x > 40 && x < 43 && y > 32 && y < 35, TEAL);
  p.fill((x, y) => x > 46 && x < 48 && y > 38 && y < 40, YELLOW);
  p.set(51, 42, NAVY);
  return finalize(p, piece);
}

/* ------------------------------------------------------------------ */
/* 02  Learn what matters: a glowing light bulb.                       */
/* ------------------------------------------------------------------ */
function lightBulb(): Uint8Array {
  const p = createPainter();
  const cx = 28.5;
  const cy = 19.5;
  const R = 9.6;

  const neckHalf = (y: number) => 6.5 - (y - 25) * (2.3 / 6);
  const glass: Pred = (x, y) =>
    sq(x - cx) + sq(y - cy) <= sq(R) || (y >= 25 && y < 31 && Math.abs(x - cx) <= neckHalf(y));
  p.fill(glass, YELLOW);
  bevel(p, YELLOW, 0, AMBER);

  // Warm core around the filament.
  p.tint((x, y, c) => c === YELLOW && sq(x - cx) + sq((y - 19) * 1.1) <= sq(5.6), YELLOW_LIGHT);
  // Specular arc on the upper left of the glass.
  p.tint((x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    const a = Math.atan2(y - cy, x - cx);
    return d >= 6.2 && d <= 7.6 && a > -2.75 && a < -1.85;
  }, CREAM);

  // Filament: two posts and a small zig-zag coil.
  for (let row = 19; row <= 30; row++) {
    p.set(26, row, ORANGE_DARK);
    p.set(30, row, ORANGE_DARK);
  }
  p.set(27, 18, ORANGE_DARK);
  p.set(28, 19, ORANGE_DARK);
  p.set(29, 18, ORANGE_DARK);

  // Screw base: alternating wide / narrow rows read as a thread.
  for (let row = 31; row < 37; row++) {
    const wide = row % 2 === 1;
    const half = wide ? 4.6 : 3.6;
    p.fill((x, y) => Math.floor(y) === row && Math.abs(x - cx) <= half, wide ? GREY_LIGHT : GREY);
  }
  // Contact tip.
  p.fill((x, y) => Math.floor(y) === 37 && Math.abs(x - cx) <= 2.6, NAVY);
  p.fill((x, y) => Math.floor(y) === 38 && Math.abs(x - cx) <= 1.6, NAVY);

  // Glow rays.
  const rays: Array<[number, number]> = [
    [-90, YELLOW],
    [-45, ORANGE],
    [-135, ORANGE],
    [0, YELLOW],
    [180, YELLOW],
  ];
  for (const [deg, color] of rays) p.ray(cx, cy, deg, 13, 16.2, color);
  return finalize(p);
}

/* ------------------------------------------------------------------ */
/* 03  Start shipping: a rocket on lift-off.                           */
/* ------------------------------------------------------------------ */
function rocket(): Uint8Array {
  const p = createPainter();
  const cx = 28.5;

  const halfWidth = (y: number) => {
    if (y < 3) return -1;
    if (y < 4) return 0.4;
    if (y < 14) return 6.5 * Math.pow((y - 3) / 11, 0.7);
    if (y < 29) return 6.5;
    if (y < 31) return 6.5 - (y - 29);
    return -1;
  };
  const hull: Pred = (x, y) => Math.abs(x - cx) <= halfWidth(y);
  const fins: Pred = (x, y) => {
    if (y < 21 || y >= 34) return false;
    const d = Math.abs(x - cx);
    return d > 4.5 && d <= Math.min(11.5, 6.5 + (y - 21) * 0.62);
  };
  const nozzle: Pred = (x, y) => y >= 31 && y < 34 && Math.abs(x - cx) <= (y >= 33 ? 4 : 3);

  p.fill(fins, TEAL);
  bevel(p, TEAL, TEAL_LIGHT, 0);
  p.fill(nozzle, GREY);
  p.tint((x, y, c) => c === GREY && x < cx - 1, GREY_LIGHT);
  p.fill(hull, CREAM);
  // Nose cone, collar and stripe.
  p.tint((x, y) => y < 10, RED);
  p.tint((x, y, c) => c === CREAM && y >= 10 && y < 12, NAVY);
  p.tint((x, y, c) => c === CREAM && y >= 25 && y < 27, RED);
  // Shade the right flank of the hull.
  p.tint((x, y, c) => c === CREAM && x - cx >= 4, GREY_LIGHT);

  // Porthole.
  p.fill((x, y) => {
    const d = Math.hypot(x - cx, y - 17.5);
    return d <= 3.6;
  }, NAVY);
  p.fill((x, y) => Math.hypot(x - cx, y - 17.5) <= 2.3, TEAL_LIGHT);
  p.set(27, 16, CREAM);

  // Flame: orange shell, yellow body, pale core.
  const flameHalf = (y: number) => 3.8 * (1 - Math.pow(Math.max(0, y - 34) / 8, 1.35));
  p.fill((x, y) => y >= 34 && y < 42 && Math.abs(x - cx) <= flameHalf(y), ORANGE);
  p.fill((x, y) => y >= 34 && y < 40 && Math.abs(x - cx) <= flameHalf(y) - 1.3, YELLOW);
  p.fill((x, y) => y >= 34 && y < 37 && Math.abs(x - cx) <= flameHalf(y) - 2.5, YELLOW_LIGHT);
  return finalize(p);
}

/* ------------------------------------------------------------------ */
/* 04  Amplify with AI: a microchip throwing spark lines.              */
/* ------------------------------------------------------------------ */
const GLYPHS: Record<string, string[]> = {
  A: [".#.", "#.#", "#.#", "###", "#.#", "#.#"],
  I: ["###", ".#.", ".#.", ".#.", ".#.", "###"],
};

function microchip(): Uint8Array {
  const p = createPainter();
  const cx = 28;
  const cy = 22;

  const pinBand = (d: number) => {
    const a = Math.abs(d);
    return (a >= 1.5 && a <= 2.5) || (a >= 5.5 && a <= 6.5);
  };
  // Pins: 4 per side, 2 cells wide, 3 cells long.
  p.fill((x, y) => {
    const dx = Math.abs(x - cx);
    const dy = Math.abs(y - cy);
    return (dx > 9 && dx <= 12 && pinBand(y - cy)) || (dy > 9 && dy <= 12 && pinBand(x - cx));
  }, YELLOW);
  p.tint((x, y) => Math.abs(x - cx) > 11 || Math.abs(y - cy) > 11, AMBER);

  // Package with chamfered corners.
  p.fill((x, y) => {
    const dx = Math.abs(x - cx);
    const dy = Math.abs(y - cy);
    return dx <= 9 && dy <= 9 && !(dx > 8 && dy > 8);
  }, NAVY);
  p.tint((x, y, c) => c === NAVY && (x - cx < -8 || y - cy < -8), PERIWINKLE);
  p.set(21, 15, CREAM); // pin-1 mark

  // Die with "AI".
  p.fill((x, y) => Math.abs(x - cx) <= 5 && Math.abs(y - cy) <= 5, MEADOW);
  const word = ["A", "I"];
  let col = 24;
  for (const ch of word) {
    GLYPHS[ch].forEach((rowBits, r) => {
      for (let k = 0; k < rowBits.length; k++) if (rowBits[k] === "#") p.set(col + k, 19 + r, MOSS);
    });
    col += 5;
  }

  // Spark lines off the corners, with short side sparks and loose embers.
  for (const deg of [-135, -45, 45, 135]) {
    p.ray(cx, cy, deg, 15.4, 19.6, YELLOW);
    p.ray(cx, cy, deg - 17, 16.2, 19.2, ORANGE);
    p.ray(cx, cy, deg + 17, 16.2, 19.2, ORANGE);
  }
  for (const deg of [-135, -45, 45, 135]) {
    const a = (deg * Math.PI) / 180;
    p.set(Math.floor(cx + Math.cos(a) * 22.2), Math.floor(cy + Math.sin(a) * 22.2), YELLOW_LIGHT);
  }
  return finalize(p);
}

let cache: Sprite[] | null = null;

/** The four scene sprites, in scene order. Deterministic; built once and memoised. */
export function buildSprites(): Sprite[] {
  if (!cache) {
    cache = [
      { name: "puzzle", cells: puzzlePiece() },
      { name: "bulb", cells: lightBulb() },
      { name: "rocket", cells: rocket() },
      { name: "chip", cells: microchip() },
    ];
  }
  return cache;
}
