/**
 * Canvas 2D pixel engine for the PixelStory stage.
 *
 * - Logical grid of GRID_COLS x GRID_ROWS cells with GRID_PAD empty cells on every side so
 *   displaced pixels can fly outside the graph paper.
 * - Graph paper (every cell, stronger every 4th) inside the grid only.
 * - Scene wipe: cells below a horizontal scan line show the next sprite (per-cell jitter gives a
 *   ragged edge), plus a velocity "tear" smear along the line.
 * - Intro: pixels pop in at hashed per-cell moments ("raining into place").
 * - Physics: every cell is a damped spring; the cursor repels, a click sends a shockwave.
 *
 * The engine never owns the animation loop. The host calls `step()` at a fixed 60 Hz rate and
 * `render()` once per animation frame, and can stop its loop whenever `busy` is false.
 * All positions passed in are in stage CSS pixels (relative to the element the canvas is
 * centred in).
 *
 * Performance notes (the look is identical to drawing every cell every frame):
 * - The canvas only covers the part of the padded area that the stage can show.
 * - The graph paper (and its faint overlay) is painted once per size into offscreen canvases
 *   and blitted.
 * - Everything is drawn in device pixels; at integer cell sizes, runs of same-coloured cells
 *   at rest are merged into one rect.
 * - While nothing is displaced, a scroll-driven wipe only redraws the rows whose content
 *   changed (the ragged edge and the tear band), not the whole frame.
 * - The spring simulation only integrates cells that are displaced or inside the repel
 *   radius, and stops once everything is at rest (also under a cursor that is not moving).
 */

import { GRID_COLS, GRID_PAD, GRID_ROWS, PALETTE, type Sprite } from "./sprites";

export { GRID_COLS, GRID_PAD, GRID_ROWS } from "./sprites";

const COLS = GRID_COLS + GRID_PAD * 2;
const ROWS = GRID_ROWS + GRID_PAD * 2;
const CELLS = GRID_COLS * GRID_ROWS;
const ALL_CELLS = Uint16Array.from({ length: CELLS }, (_, c) => c);

// Springs (per 60 Hz step).
const SPRING_K = 0.045;
const DAMPING = 0.86;
const MAX_OFFSET = 32; // cells
// Cursor repel.
const REPEL_RADIUS = 10; // cells
const REPEL_FORCE = 0.5; // x S
const CURSOR_LAG = 0.2;
// Click shockwave.
const SHOCK_ATTACK = 0.05;
const SHOCK_DECAY = 0.965;
const SHOCK_FORCE = 0.56; // x S
const SHOCK_REACH = 20; // cells
// Intro assemble.
const INTRO_DELAY = 250;
const INTRO_DURATION = 1300;
const POP_WINDOW = 0.16;
const POP_SCALE = 0.85;
// Scan-line tear.
const TEAR_BAND = 2.4; // cells either side of the line
const TEAR_ALPHA = 0.7;
// Paper overlay drawn over the sprite.
const OVERLAY_ALPHA = 0.18;
// Under a cursor that has stopped, below this speed (px per step, far below one device pixel)
// everything has settled and the simulation can pause until the cursor moves again.
const STILL = 0.002;

// Row states for incremental redraws.
const ROW_CUR = 0;
const ROW_NXT = 1;
const ROW_MIXED = 2; // ragged edge or tear: redrawn every time the line moves

// fillStyle tracking: palette index, or one of these.
const FILL_NONE = -1;
const FILL_SCAN = -2;

export const PIXEL_THEME = {
  grid: "#e7e5dd",
  gridStrong: "#dcd9cf",
  scan: "#ffffff",
} as const;

export type PixelLayout = {
  /** Cell size in CSS px. */
  S: number;
  /** Size of the padded drawing area (grid + GRID_PAD cells on every side), CSS px. */
  width: number;
  height: number;
  /** Offset of the padded drawing area inside the stage. The canvas element itself only covers
   *  the part of it that lies inside the stage. */
  left: number;
  top: number;
  /** The visible 56 x 44 graph-paper area, in stage coordinates. */
  gridLeft: number;
  gridTop: number;
  gridWidth: number;
  gridHeight: number;
};

/** Cell size for a stage. `compact` is the <=820px layout. */
export function cellSizeFor(stageW: number, stageH: number, compact: boolean): number {
  const fx = compact ? 0.82 : 0.46;
  const fy = compact ? 0.46 : 0.56;
  return Math.max(4, Math.floor(Math.min((stageW * fx) / GRID_COLS, (stageH * fy) / GRID_ROWS)));
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Deterministic 0..1 hash. */
function hash(n: number): number {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Graph paper in grid-local CSS px (the caller sets the transform). `lw` is one device pixel. */
function paintPaper(ctx: CanvasRenderingContext2D, S: number, lw: number) {
  const w = GRID_COLS * S;
  const h = GRID_ROWS * S;
  for (const strong of [false, true]) {
    ctx.fillStyle = strong ? PIXEL_THEME.gridStrong : PIXEL_THEME.grid;
    for (let q = 0; q <= GRID_COLS; q++) {
      if ((q % 4 === 0) !== strong) continue;
      ctx.fillRect(q * S - (q === GRID_COLS ? lw : 0), 0, lw, h);
    }
    for (let r = 0; r <= GRID_ROWS; r++) {
      if ((r % 4 === 0) !== strong) continue;
      ctx.fillRect(0, r * S - (r === GRID_ROWS ? lw : 0), w, lw);
    }
  }
}

export type PixelEngineOptions = {
  /** prefers-reduced-motion: no intro, no physics, no tear. */
  reducedMotion?: boolean;
};

export class PixelEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly spriteSource: Sprite[] | (() => Sprite[]);
  private spriteList: Sprite[] | null = null;
  private readonly reduced: boolean;

  private S = 0;
  private dpr = 1;
  private sized = false;
  layout: PixelLayout = {
    S: 0,
    width: 0,
    height: 0,
    left: 0,
    top: 0,
    gridLeft: 0,
    gridTop: 0,
    gridWidth: 0,
    gridHeight: 0,
  };

  // Device-pixel geometry (canvas-local). The canvas starts `devX` / `devY` device px into the
  // padded area; every position is snapped exactly like `round(cssPx * dpr)`.
  private devX = 0;
  private devY = 0;
  private placement = "";
  private cell = 0; // S * dpr
  private mergeRuns = false; // cells are a whole number of device px
  private readonly colX = new Float64Array(GRID_COLS);
  private readonly rowY = new Float64Array(GRID_ROWS + 1);

  // Pre-rendered graph paper (alpha 1) and its faint overlay (alpha OVERLAY_ALPHA).
  private paper: HTMLCanvasElement | null = null;
  private overlay: HTMLCanvasElement | null = null;
  private paperX = 0;
  private paperY = 0;
  private paperStale = true;

  // Per-cell constants.
  private readonly noise = new Float32Array(CELLS);
  private readonly jitter = new Float32Array(CELLS);
  private readonly tearWidth = new Uint8Array(CELLS);
  private readonly tearShift = new Int8Array(CELLS);
  private readonly dirX = new Float32Array(CELLS);
  private readonly dirY = new Float32Array(CELLS);
  // Per-row jitter range (ragged-edge extent of each row).
  private readonly rowJitMin = new Float32Array(GRID_ROWS);
  private readonly rowJitMax = new Float32Array(GRID_ROWS);

  // Physics state (CSS px).
  private readonly offX = new Float32Array(CELLS);
  private readonly offY = new Float32Array(CELLS);
  private readonly velX = new Float32Array(CELLS);
  private readonly velY = new Float32Array(CELLS);
  // Cells with a non-zero state, plus scratch buffers for the next step.
  private live = new Uint16Array(CELLS);
  private liveNext = new Uint16Array(CELLS);
  private liveCount = 0;
  private readonly liveFlag = new Uint8Array(CELLS);
  private readonly candidates = new Uint16Array(CELLS);
  private moving = false;
  /** Everything has settled under a cursor that is not moving: nothing to simulate. */
  private still = false;

  // Pointer (padded-area-local CSS px).
  private pointerOn = false;
  private mx = 0;
  private my = 0;
  private cx = 0;
  private cy = 0;

  // Shockwave.
  private shockX = 0;
  private shockY = 0;
  private impulse = 0;
  private rising = false;

  // Intro.
  private introStart = -1;
  private introDone = false;

  // Redraw bookkeeping.
  private dirty = true;
  private lastScene = Number.NaN;
  private lastLine = Number.NaN;
  /** Sprite pair (i * n + j) the canvas currently shows with nothing displaced, or -1. */
  private cleanPair = -1;
  private rowState = new Uint8Array(GRID_ROWS);
  private rowStateNext = new Uint8Array(GRID_ROWS);

  // Draw state tracking (avoids redundant fillStyle / globalAlpha writes).
  private fill = FILL_NONE;
  private alpha = 1;

  constructor(
    canvas: HTMLCanvasElement,
    sprites: Sprite[] | (() => Sprite[]),
    options: PixelEngineOptions = {},
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.spriteSource = sprites;
    this.reduced = Boolean(options.reducedMotion);
    if (this.reduced) this.introDone = true;

    this.rowJitMin.fill(1);
    this.rowJitMax.fill(-1);
    for (let c = 0; c < CELLS; c++) {
      const row = Math.floor(c / GRID_COLS);
      // Hashed threshold with a slight top-to-bottom bias so the pixels read as falling,
      // scaled so every cell has finished popping when the timeline reaches 1.
      this.noise[c] = (0.72 * hash(c + 1) + 0.28 * (row / GRID_ROWS)) * (1 - POP_WINDOW);
      const jit = hash(c * 3.1 + 17) * 2 - 1;
      this.jitter[c] = jit;
      const t = hash(c * 7.7 + 5);
      this.tearWidth[c] = t < 0.5 ? 1 : t < 0.82 ? 2 : 3;
      this.tearShift[c] = Math.round(hash(c * 1.9 + 41) * 2 - 1);
      const a = hash(c * 5.3 + 2) * Math.PI * 2;
      this.dirX[c] = Math.cos(a);
      this.dirY[c] = Math.sin(a);
      // Same float32 value the per-cell test reads.
      const j32 = this.jitter[c];
      if (j32 < this.rowJitMin[row]) this.rowJitMin[row] = j32;
      if (j32 > this.rowJitMax[row]) this.rowJitMax[row] = j32;
    }
  }

  /** Build the sprites now (they are otherwise built on first use). Safe to call repeatedly. */
  prepare() {
    this.sprites();
  }

  private sprites(): Sprite[] {
    if (!this.spriteList) {
      const src = this.spriteSource;
      this.spriteList = typeof src === "function" ? src() : src;
    }
    return this.spriteList;
  }

  /** Size the canvas for a stage. Returns the layout (also kept on `engine.layout`). */
  resize(stageW: number, stageH: number, compact: boolean): PixelLayout {
    const S = cellSizeFor(stageW, stageH, compact);
    const dpr = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, 2);
    const width = COLS * S;
    const height = ROWS * S;
    const left = Math.round((stageW - width) / 2);
    const top = Math.round((stageH - height) / 2);

    if (!this.sized || S !== this.S || dpr !== this.dpr) {
      // Offsets are in px: a new cell size invalidates them.
      this.resetPhysics();
    }

    // Only the part of the padded area inside the stage can ever be seen (the stage clips).
    const devX = Math.floor(Math.max(0, -left) * dpr);
    const devY = Math.floor(Math.max(0, -top) * dpr);
    const cw = Math.max(1, Math.ceil(Math.min(width, stageW - left) * dpr) - devX);
    const ch = Math.max(1, Math.ceil(Math.min(height, stageH - top) * dpr) - devY);

    const geometryChanged =
      !this.sized || S !== this.S || dpr !== this.dpr || devX !== this.devX || devY !== this.devY;
    if (!this.sized || cw !== this.canvas.width || ch !== this.canvas.height || dpr !== this.dpr) {
      this.canvas.width = cw;
      this.canvas.height = ch;
      this.canvas.style.width = `${cw / dpr}px`;
      this.canvas.style.height = `${ch / dpr}px`;
      if (this.ctx) this.ctx.imageSmoothingEnabled = false;
    }
    const transform = `translate3d(${left + devX / dpr}px, ${top + devY / dpr}px, 0)`;
    if (transform !== this.placement) {
      this.placement = transform;
      this.canvas.style.transform = transform;
    }

    this.sized = true;
    this.S = S;
    this.dpr = dpr;
    this.devX = devX;
    this.devY = devY;
    if (geometryChanged) {
      const g0 = GRID_PAD * S;
      this.cell = S * dpr;
      this.mergeRuns = Math.abs(this.cell - Math.round(this.cell)) < 1e-9;
      for (let col = 0; col < GRID_COLS; col++) this.colX[col] = Math.round((g0 + col * S) * dpr) - devX;
      for (let row = 0; row <= GRID_ROWS; row++) this.rowY[row] = Math.round((g0 + row * S) * dpr) - devY;
      this.paperStale = true;
    }

    this.layout = {
      S,
      width,
      height,
      left,
      top,
      gridLeft: left + GRID_PAD * S,
      gridTop: top + GRID_PAD * S,
      gridWidth: GRID_COLS * S,
      gridHeight: GRID_ROWS * S,
    };
    this.dirty = true;
    this.cleanPair = -1;
    return this.layout;
  }

  /** Begin the pixel-rain intro (once). */
  startIntro(now: number) {
    if (this.introStart >= 0 || this.reduced) return;
    this.introStart = now;
    this.dirty = true;
  }

  get introStarted() {
    return this.introStart >= 0 || this.reduced;
  }

  private insideGrid(lx: number, ly: number, marginCells: number) {
    const S = this.S;
    const g0x = GRID_PAD * S - marginCells * S;
    const g0y = GRID_PAD * S - marginCells * S;
    return (
      lx >= g0x &&
      ly >= g0y &&
      lx <= g0x + (GRID_COLS + marginCells * 2) * S &&
      ly <= g0y + (GRID_ROWS + marginCells * 2) * S
    );
  }

  /** Pointer position in stage px. Repel only acts while it is over the graph paper. */
  setPointer(x: number, y: number) {
    if (this.reduced || !this.sized) return;
    const lx = x - this.layout.left;
    const ly = y - this.layout.top;
    if (!this.insideGrid(lx, ly, 1)) {
      this.clearPointer();
      return;
    }
    if (!this.pointerOn) {
      // Snap the lagged cursor on entry so it does not sweep in from an old position.
      this.cx = lx;
      this.cy = ly;
      this.still = false;
    } else if (lx !== this.mx || ly !== this.my) {
      this.still = false;
    }
    this.pointerOn = true;
    this.mx = lx;
    this.my = ly;
  }

  clearPointer() {
    if (this.pointerOn) this.still = false;
    this.pointerOn = false;
  }

  /** Radial impulse from a click (stage px). Returns false when ignored. */
  shockwave(x: number, y: number): boolean {
    if (this.reduced || !this.sized) return false;
    const lx = x - this.layout.left;
    const ly = y - this.layout.top;
    if (!this.insideGrid(lx, ly, 2)) return false;
    this.shockX = lx;
    this.shockY = ly;
    this.impulse = 0;
    this.rising = true;
    this.still = false;
    return true;
  }

  /** True while anything is still animating. When false, the host can stop its loop until the
   *  next input (pointer, click, scroll, resize). */
  get busy() {
    if (this.introStart >= 0 && !this.introDone) return true;
    if (this.rising || this.impulse > 0) return true;
    if (this.still) return false;
    return this.pointerOn || this.liveCount > 0;
  }

  private resetPhysics() {
    for (let k = 0; k < this.liveCount; k++) this.liveFlag[this.live[k]] = 0;
    this.liveCount = 0;
    this.offX.fill(0);
    this.offY.fill(0);
    this.velX.fill(0);
    this.velY.fill(0);
    this.moving = false;
    this.still = false;
  }

  /** Advance the spring simulation by one 60 Hz step. */
  step() {
    if (this.reduced || !this.sized) return;
    const shockOn = this.rising || this.impulse > 0;
    const forced = this.pointerOn || shockOn;
    if ((!forced && this.liveCount === 0) || (this.still && !shockOn)) {
      this.moving = false;
      return;
    }

    if (this.pointerOn) {
      this.cx += (this.mx - this.cx) * CURSOR_LAG;
      this.cy += (this.my - this.cy) * CURSOR_LAG;
    }
    if (this.rising) {
      this.impulse += SHOCK_ATTACK;
      if (this.impulse >= 1) {
        this.impulse = 1;
        this.rising = false;
      }
    } else if (this.impulse > 0) {
      this.impulse *= SHOCK_DECAY;
      if (this.impulse < 0.003) this.impulse = 0;
    }

    const S = this.S;
    const R = REPEL_RADIUS * S;
    const R2 = R * R;
    const repel = REPEL_FORCE * S;
    const shock = SHOCK_FORCE * S * this.impulse;
    const reach2 = (SHOCK_REACH * S) ** 2;
    const maxOff = MAX_OFFSET * S;
    const base = GRID_PAD * S + S / 2;
    const { offX, offY, velX, velY, dirX, dirY, liveFlag, candidates } = this;
    const pointerOn = this.pointerOn;
    const cx = this.cx;
    const cy = this.cy;
    const sx = this.shockX;
    const sy = this.shockY;

    // Cells that can change this step: every cell during a shockwave; otherwise the displaced
    // ones plus the cells at home inside the repel radius. All others stay exactly at rest.
    let count = 0;
    let list = candidates;
    if (shock > 0) {
      list = ALL_CELLS;
      count = CELLS;
    } else {
      const live = this.live;
      for (let k = 0; k < this.liveCount; k++) candidates[count++] = live[k];
      if (pointerOn) {
        const c0 = Math.max(0, Math.floor((cx - R - base) / S));
        const c1 = Math.min(GRID_COLS - 1, Math.ceil((cx + R - base) / S));
        const r0 = Math.max(0, Math.floor((cy - R - base) / S));
        const r1 = Math.min(GRID_ROWS - 1, Math.ceil((cy + R - base) / S));
        for (let row = r0; row <= r1; row++) {
          const dy = base + row * S - cy;
          for (let col = c0; col <= c1; col++) {
            const c = row * GRID_COLS + col;
            if (liveFlag[c]) continue;
            const dx = base + col * S - cx;
            if (dx * dx + dy * dy < R2) candidates[count++] = c;
          }
        }
      }
    }

    const next = this.liveNext;
    let nextCount = 0;
    let maxV = 0;
    let maxO = 0;
    for (let k = 0; k < count; k++) {
      const c = list[k];
      const col = c % GRID_COLS;
      const row = (c - col) / GRID_COLS;
      let ox = offX[c];
      let oy = offY[c];
      const px = base + col * S + ox;
      const py = base + row * S + oy;
      let fx = -ox * SPRING_K;
      let fy = -oy * SPRING_K;

      if (pointerOn) {
        const dx = px - cx;
        const dy = py - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const d = Math.sqrt(d2);
          const f = (1 - d / R) * repel;
          if (d > 0.001) {
            fx += (dx / d) * f;
            fy += (dy / d) * f;
          } else {
            fx += dirX[c] * f;
            fy += dirY[c] * f;
          }
        }
      }
      if (shock > 0) {
        const dx = px - sx;
        const dy = py - sy;
        const d2 = dx * dx + dy * dy;
        const d = Math.sqrt(d2);
        const f = shock / (1 + d2 / reach2);
        if (d > 0.001) {
          fx += (dx / d) * f;
          fy += (dy / d) * f;
        } else {
          fx += dirX[c] * f;
          fy += dirY[c] * f;
        }
      }

      let vx = (velX[c] + fx) * DAMPING;
      let vy = (velY[c] + fy) * DAMPING;
      ox += vx;
      oy += vy;
      if (ox > maxOff) {
        ox = maxOff;
        vx = 0;
      } else if (ox < -maxOff) {
        ox = -maxOff;
        vx = 0;
      }
      if (oy > maxOff) {
        oy = maxOff;
        vy = 0;
      } else if (oy < -maxOff) {
        oy = -maxOff;
        vy = 0;
      }
      offX[c] = ox;
      offY[c] = oy;
      velX[c] = vx;
      velY[c] = vy;

      if (ox !== 0 || oy !== 0 || vx !== 0 || vy !== 0) {
        liveFlag[c] = 1;
        next[nextCount++] = c;
      } else {
        liveFlag[c] = 0;
      }

      const av = Math.abs(vx) + Math.abs(vy);
      if (av > maxV) maxV = av;
      const ao = Math.abs(ox) + Math.abs(oy);
      if (ao > maxO) maxO = ao;
    }
    this.liveNext = this.live;
    this.live = next;
    this.liveCount = nextCount;

    this.moving = maxV > 0.02;
    if (!forced && maxV < 0.01 && maxO < 0.1) {
      // Settled: snap home and stop simulating until the next input.
      for (let k = 0; k < this.liveCount; k++) {
        const c = this.live[k];
        offX[c] = 0;
        offY[c] = 0;
        velX[c] = 0;
        velY[c] = 0;
        liveFlag[c] = 0;
      }
      this.liveCount = 0;
      this.moving = false;
      this.dirty = true;
    } else if (
      pointerOn &&
      !shockOn &&
      maxV < STILL &&
      Math.abs(this.mx - this.cx) < STILL &&
      Math.abs(this.my - this.cy) < STILL
    ) {
      // Balanced against a cursor that has stopped: nothing visible can change until it moves.
      this.still = true;
    }
  }

  // ---------------------------------------------------------------- drawing

  private setFill(ctx: CanvasRenderingContext2D, k: number) {
    if (this.fill !== k) {
      ctx.fillStyle = k === FILL_SCAN ? PIXEL_THEME.scan : PALETTE[k];
      this.fill = k;
    }
  }

  private setAlpha(ctx: CanvasRenderingContext2D, a: number) {
    if (this.alpha !== a) {
      ctx.globalAlpha = a;
      this.alpha = a;
    }
  }

  /** Paint the graph paper and its overlay into offscreen canvases (once per size). */
  private buildPaper() {
    this.paperStale = false;
    const S = this.S;
    const dpr = this.dpr;
    const gx = GRID_PAD * S * dpr - this.devX;
    const gy = GRID_PAD * S * dpr - this.devY;
    const px = Math.floor(gx);
    const py = Math.floor(gy);
    const fx = gx - px;
    const fy = gy - py;
    const w = Math.max(1, Math.ceil(fx + GRID_COLS * S * dpr));
    const h = Math.max(1, Math.ceil(fy + GRID_ROWS * S * dpr));
    this.paperX = px;
    this.paperY = py;
    const make = (existing: HTMLCanvasElement | null, alpha: number) => {
      const c = existing ?? document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      if (g) {
        g.setTransform(dpr, 0, 0, dpr, fx, fy);
        g.globalAlpha = alpha;
        paintPaper(g, S, 1 / dpr);
      }
      return c;
    };
    this.paper = make(this.paper, 1);
    // Drawn line by line at OVERLAY_ALPHA onto transparent, so crossings accumulate exactly as
    // they do when the lines are painted over the sprite one by one.
    this.overlay = make(this.overlay, OVERLAY_ALPHA);
  }

  /**
   * Cells of rows r0..r1, row-major (so overlaps stack exactly as before). Device space.
   * Runs of same-coloured cells at rest are merged when cells are whole device pixels.
   */
  private drawCells(
    ctx: CanvasRenderingContext2D,
    r0: number,
    r1: number,
    cur: Uint8Array,
    nxt: Uint8Array,
    transitioning: boolean,
    line: number,
    introP: number,
  ) {
    const S = this.S;
    const dpr = this.dpr;
    const cell = this.cell;
    const g0 = GRID_PAD * S;
    const devX = this.devX;
    const devY = this.devY;
    const merge = this.mergeRuns;
    const { offX, offY, noise, jitter, colX, rowY } = this;
    const intro = introP < 1;
    // Local copy of the fillStyle tracker (written back at the end). globalAlpha is 1 here
    // except around pops, which restore it.
    let fill = this.fill;

    for (let row = r0; row <= r1; row++) {
      const rowCentre = g0 + (row + 0.5) * S;
      const y = rowY[row];
      let runK = 0;
      let runX = 0;
      let runN = 0;
      for (let col = 0; col < GRID_COLS; col++) {
        const c = row * GRID_COLS + col;
        let k = cur[c];
        if (transitioning && line < rowCentre + jitter[c] * S) k = nxt[c];
        const e = intro ? introP - noise[c] : 1;
        if (k && e < 0) k = 0;
        const ox = offX[c];
        const oy = offY[c];
        if (merge && runN && k === runK && ox === 0 && oy === 0 && e >= POP_WINDOW) {
          runN++;
          continue;
        }
        if (runN) {
          if (fill !== runK) {
            ctx.fillStyle = PALETTE[runK];
            fill = runK;
          }
          ctx.fillRect(runX, y, runN * cell, cell);
          runN = 0;
        }
        if (!k) continue;
        if (e < POP_WINDOW) {
          // Popping in: scaled, dropped and fading (intro only).
          const t = e / POP_WINDOW;
          const size = S * (1 + POP_SCALE * (1 - t));
          const drop = (1 - t) * (1 - t) * 2.5 * S;
          const inset = (size - S) / 2;
          ctx.globalAlpha = clamp01(e / (0.45 * POP_WINDOW));
          if (fill !== k) {
            ctx.fillStyle = PALETTE[k];
            fill = k;
          }
          ctx.fillRect(
            Math.round((g0 + col * S + ox - inset) * dpr) - devX,
            Math.round((g0 + row * S + oy - inset - drop) * dpr) - devY,
            size * dpr,
            size * dpr,
          );
          ctx.globalAlpha = 1;
          continue;
        }
        if (ox === 0 && oy === 0) {
          if (merge) {
            runK = k;
            runX = colX[col];
            runN = 1;
            continue;
          }
          if (fill !== k) {
            ctx.fillStyle = PALETTE[k];
            fill = k;
          }
          ctx.fillRect(colX[col], y, cell, cell);
          continue;
        }
        if (fill !== k) {
          ctx.fillStyle = PALETTE[k];
          fill = k;
        }
        ctx.fillRect(
          Math.round((g0 + col * S + ox) * dpr) - devX,
          Math.round((g0 + row * S + oy) * dpr) - devY,
          cell,
          cell,
        );
      }
      if (runN) {
        if (fill !== runK) {
          ctx.fillStyle = PALETTE[runK];
          fill = runK;
        }
        ctx.fillRect(runX, y, runN * cell, cell);
      }
    }
    this.fill = fill;
  }

  /** Velocity tear for rows r0..r1: smear the incoming colours along the scan line. */
  private drawTear(
    ctx: CanvasRenderingContext2D,
    r0: number,
    r1: number,
    cur: Uint8Array,
    nxt: Uint8Array,
    line: number,
    velocity: number,
  ) {
    const S = this.S;
    const dpr = this.dpr;
    const g0 = GRID_PAD * S;
    const devX = this.devX;
    const devY = this.devY;
    const speed = Math.abs(velocity);
    const alpha = TEAR_ALPHA * clamp01(0.25 + 6 * speed);
    const band = TEAR_BAND * S;
    const shiftAmount = Math.min(1, speed * 14) * S;
    const rowFrom = Math.max(r0, Math.floor((line - band - g0) / S) - 1);
    const rowTo = Math.min(r1, Math.ceil((line + band - g0) / S) + 1);
    const streakH = Math.max(1, 0.16 * S) * dpr;
    const { offX, offY, tearWidth, tearShift } = this;
    for (let row = rowFrom; row <= rowTo; row++) {
      const rowCentre = g0 + (row + 0.5) * S;
      if (Math.abs(line - rowCentre) >= band) continue;
      for (let col = 0; col < GRID_COLS; col++) {
        const c = row * GRID_COLS + col;
        const b = nxt[c];
        if (!b || b === cur[c]) continue;
        const w = tearWidth[c];
        const x = Math.round((g0 + col * S + offX[c] + tearShift[c] * shiftAmount) * dpr);
        // The streak is placed from the snapped CSS y, exactly as before (same float rounding).
        const yCss = Math.round((g0 + row * S + offY[c]) * dpr) / dpr;
        this.setAlpha(ctx, alpha);
        this.setFill(ctx, b);
        ctx.fillRect(x - devX, yCss * dpr - devY, S * w * dpr, S * dpr);
        if (w === 3) {
          this.setAlpha(ctx, alpha * 0.5);
          this.setFill(ctx, FILL_SCAN);
          ctx.fillRect(x - devX, Math.round((yCss + 0.4 * S) * dpr) - devY, S * w * dpr, streakH);
        }
      }
    }
    this.setAlpha(ctx, 1);
  }

  /** Row states for the scan-line wipe (which sprite each row shows, or mixed). */
  private computeRows(out: Uint8Array, transitioning: boolean, line: number, tear: boolean) {
    if (!transitioning) {
      out.fill(ROW_CUR);
      return;
    }
    const S = this.S;
    const g0 = GRID_PAD * S;
    for (let row = 0; row < GRID_ROWS; row++) {
      const rowCentre = g0 + (row + 0.5) * S;
      out[row] =
        line >= rowCentre + this.rowJitMax[row] * S
          ? ROW_CUR
          : line < rowCentre + this.rowJitMin[row] * S
            ? ROW_NXT
            : ROW_MIXED;
    }
    if (tear) {
      // The tear rows plus one row either side (device-pixel spill at fractional DPR).
      const band = TEAR_BAND * S;
      const from = Math.max(0, Math.floor((line - band - g0) / S) - 1);
      const to = Math.min(GRID_ROWS - 1, Math.ceil((line + band - g0) / S) + 1);
      for (let row = from; row <= to; row++) out[row] = ROW_MIXED;
    }
  }

  /**
   * Draw a frame.
   * @param scene    fractional scene value, 0..sprites.length-1
   * @param lineY    scan-line position in stage px
   * @param velocity scene change per 60 Hz step (drives the tear)
   */
  render(now: number, scene: number, lineY: number, velocity: number) {
    const ctx = this.ctx;
    if (!ctx || !this.sized) return;

    let introP = 1;
    if (!this.reduced) {
      introP = this.introStart < 0 ? 0 : clamp01((now - this.introStart - INTRO_DELAY) / INTRO_DURATION);
    }
    const introRunning = this.introStart >= 0 && !this.introDone;

    if (introP <= 0) {
      // Before the intro: bare graph paper (no sprites needed yet).
      if (!this.dirty) return;
      this.dirty = false;
      this.lastScene = Number.NaN;
      this.cleanPair = -1;
      if (this.paperStale || !this.paper) this.buildPaper();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      if (this.paper) ctx.drawImage(this.paper, this.paperX, this.paperY);
      return;
    }

    const sprites = this.sprites();
    const n = sprites.length;
    const s = Math.min(Math.max(scene, 0), n - 1);
    const i = Math.min(Math.floor(s), n - 1);
    const f = s - i;
    const j = Math.min(i + 1, n - 1);
    const transitioning = !this.reduced && f > 0.0005 && j !== i;

    if (!this.dirty && !introRunning && !this.moving && s === this.lastScene && lineY === this.lastLine) return;
    const wasDirty = this.dirty;
    this.dirty = false;
    this.lastScene = s;
    this.lastLine = lineY;
    if (introRunning && introP >= 1) this.introDone = true;

    if (this.paperStale || !this.paper || !this.overlay) this.buildPaper();
    const paper = this.paper as HTMLCanvasElement;
    const overlay = this.overlay as HTMLCanvasElement;

    const cur = sprites[i].cells;
    const nxt = sprites[j].cells;
    const line = lineY - this.layout.top; // padded-area-local
    const tear = transitioning && f > 0.001 && f < 0.999;
    const pair = i * n + j;
    const clean = introP >= 1 && this.liveCount === 0;
    const W = this.canvas.width;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.fill = FILL_NONE;
    this.alpha = 1;
    ctx.globalAlpha = 1;

    const rows = this.rowStateNext;
    this.computeRows(rows, transitioning, line, tear);

    if (clean && !wasDirty && this.cleanPair === pair) {
      // Incremental: only rows whose content changed (ragged edge, tear, rows the line crossed).
      const prev = this.rowState;
      let lo = GRID_ROWS;
      let hi = -1;
      for (let row = 0; row < GRID_ROWS; row++) {
        if (rows[row] === ROW_MIXED || rows[row] !== prev[row]) {
          if (row < lo) lo = row;
          hi = row;
        }
      }
      this.rowStateNext = prev;
      this.rowState = rows;
      if (hi < 0) return;
      const yTop = this.rowY[lo];
      // One extra device row below: a fractional-DPR cell edge can spill into it.
      const yBot = this.rowY[hi + 1] + 1;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, yTop, W, yBot - yTop);
      ctx.clip();
      ctx.clearRect(0, yTop, W, yBot - yTop);
      ctx.drawImage(paper, this.paperX, this.paperY);
      this.drawCells(ctx, Math.max(0, lo - 1), Math.min(GRID_ROWS - 1, hi + 1), cur, nxt, transitioning, line, 1);
      if (tear) this.drawTear(ctx, lo, hi, cur, nxt, line, velocity);
      ctx.drawImage(overlay, this.paperX, this.paperY);
      ctx.restore();
      this.fill = FILL_NONE;
      this.alpha = 1;
      return;
    }

    // Full frame.
    this.rowStateNext = this.rowState;
    this.rowState = rows;
    this.cleanPair = clean ? pair : -1;
    ctx.clearRect(0, 0, W, this.canvas.height);
    ctx.drawImage(paper, this.paperX, this.paperY);
    this.drawCells(ctx, 0, GRID_ROWS - 1, cur, nxt, transitioning, line, introP);
    if (tear) this.drawTear(ctx, 0, GRID_ROWS - 1, cur, nxt, line, velocity);
    // Faint paper texture over the sprite, so the cells read as plotted on graph paper.
    this.setAlpha(ctx, 1);
    ctx.drawImage(overlay, this.paperX, this.paperY);
  }
}
