/*
 * A procedural watercolour valley, drawn in SVG (viewBox 1600 x 640, anchored to the
 * bottom so it can be cropped from the top and the sides).
 *
 * Back to front: a warm haze behind the ranges, pale lavender far mountains, a snow
 * peak with an alpenglow face, a periwinkle middle range, a band of mist, misty teal
 * forest hills, a lake that mirrors the sky, two forested banks, a sunlit meadow with
 * flowers and grass, and a few tall pines framing the sides.
 *
 * The painted feel comes from SVG filters only: feTurbulence + feDisplacementMap for
 * wobbly brush edges, a low-frequency wash that lifts pigment in patches, an eroded rim
 * that darkens each shape's outline, and a fine paper grain.
 *
 * All geometry is generated once at module load from a seeded PRNG using integer
 * hashing and plain arithmetic, so server and client produce identical markup.
 */

const W = 1600;
const H = 640;
const L = -40; // shapes overhang the frame so displaced edges never show a gap
const R = W + 40;
const BASE = H + 40;

type Pt = [number, number];

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Half-unit precision keeps the markup small; the brush filters hide the rounding. */
const f = (n: number) => String(Math.round(n * 2) / 2);

/** Midpoint displacement between hand-placed key points. */
function ridge(keys: Pt[], seed: number, rough: number, depth: number): Pt[] {
  const rand = seeded(seed);
  let pts = keys.map(([x, y]) => [x, y] as Pt);
  for (let d = 0; d < depth; d++) {
    const next: Pt[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const len = x1 - x0;
      next.push([(x0 + x1) / 2 + (rand() - 0.5) * len * 0.2, (y0 + y1) / 2 + (rand() - 0.5) * len * rough], pts[i]);
    }
    pts = next;
  }
  return pts;
}

/** Closed shape: straight segments along a ridge, down to `base`. */
function jagged(pts: Pt[], base = BASE) {
  let d = `M${f(pts[0][0])} ${base}`;
  for (const [x, y] of pts) d += `L${f(x)} ${f(y)}`;
  return `${d}L${f(pts[pts.length - 1][0])} ${base}Z`;
}

/** Closed shape: a smooth curve through the ridge midpoints, down to `base`. */
function smooth(pts: Pt[], base = BASE) {
  let d = `M${f(pts[0][0])} ${base}L${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += `Q${f(x)} ${f(y)} ${f((x + nx) / 2)} ${f((y + ny) / 2)}`;
  }
  const [lx, ly] = pts[pts.length - 1];
  return `${d}L${f(lx)} ${f(ly)}L${f(lx)} ${base}Z`;
}

/** y of a polyline at x (linear). */
function yAt(pts: Pt[], x: number) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
}

/**
 * Shadow facets: for each hand-placed summit, the face to the right of its spine,
 * following the ridge down to the next valley.
 */
function facets(keys: Pt[], line: Pt[], base: number) {
  const out: string[] = [];
  for (let i = 1; i < keys.length - 1; i++) {
    const [px, py] = keys[i];
    if (py > keys[i - 1][1] || py > keys[i + 1][1]) continue;
    const nx = keys[i + 1][0];
    const spineX = px + (base - py) * 0.42;
    let d = `M${f(px)} ${f(py)}`;
    for (const [x, y] of line) if (x > px && x < nx) d += `L${f(x)} ${f(y)}`;
    d += `L${f(nx)} ${f(keys[i + 1][1])}L${f(nx + (base - keys[i + 1][1]) * 0.3)} ${base}L${f(spineX)} ${base}Z`;
    out.push(d);
  }
  return out;
}

/** A pine: drooping tiers stepping out down both sides, then a short trunk. */
function pine(x: number, base: number, h: number, w: number, rand: () => number) {
  const tiers = 5 + Math.floor(rand() * 3);
  const top = base - h;
  const crown = h * 0.9;
  const tierH = crown / tiers;
  const right: Pt[] = [];
  const left: Pt[] = [];
  for (let t = 1; t <= tiers; t++) {
    const y = top + tierH * t;
    const spread = (w / 2) * (0.2 + (0.8 * t) / tiers);
    const sr = spread * (0.82 + rand() * 0.36);
    const sl = spread * (0.82 + rand() * 0.36);
    right.push([x + sr, y]);
    left.push([x - sl, y]);
    if (t < tiers) {
      right.push([x + sr * 0.38, y - tierH * 0.18]);
      left.push([x - sl * 0.38, y - tierH * 0.18]);
    }
  }
  const trunk = Math.max(0.9, w * 0.045);
  const yc = top + crown;
  const full =
    `M${f(x)} ${f(top)}` +
    right.map(([px, py]) => `L${f(px)} ${f(py)}`).join("") +
    `L${f(x + trunk)} ${f(yc)}L${f(x + trunk)} ${f(base)}L${f(x - trunk)} ${f(base)}L${f(x - trunk)} ${f(yc)}` +
    [...left].reverse().map(([px, py]) => `L${f(px)} ${f(py)}`).join("") +
    "Z";
  // The sunlit (left) half, painted over the dark body.
  const lit =
    `M${f(x)} ${f(top)}` + left.map(([px, py]) => `L${f(px)} ${f(py)}`).join("") + `L${f(x)} ${f(yc)}Z`;
  return { full, lit };
}

type Tree = { full: string; lit: string; tone: string; base: number };

const FOREST_TONES = ["#2f4a35", "#36543b", "#3d5c3f", "#2a4232"];

function forest(
  seed: number,
  from: number,
  to: number,
  step: number,
  baseAt: (x: number) => number,
  hMin: number,
  hMax: number,
): Tree[] {
  const rand = seeded(seed);
  const trees: Tree[] = [];
  for (let x = from; x < to; x += step * (0.6 + rand() * 0.8)) {
    const h = hMin + rand() * (hMax - hMin);
    const base = baseAt(x) + 4 + rand() * 10;
    const { full, lit } = pine(x, base, h, h * (0.34 + rand() * 0.1), rand);
    trees.push({ full, lit, tone: FOREST_TONES[Math.floor(rand() * FOREST_TONES.length)], base });
  }
  return trees.sort((a, b) => a.base - b.base);
}

/* ---------------- Geometry (computed once) ---------------- */

const FAR_KEYS: Pt[] = [
  [L, 238], [110, 212], [250, 168], [370, 214], [500, 196], [630, 236],
  [760, 214], [880, 240], [990, 204], [1080, 214], [1210, 196], [1330, 214],
  [1460, 176], [R, 206],
];
const FAR = ridge(FAR_KEYS, 11, 0.32, 4);

const PEAK_KEYS: Pt[] = [
  [900, 330], [975, 262], [1035, 214], [1085, 170], [1130, 118], [1168, 146],
  [1205, 158], [1250, 196], [1310, 226], [1380, 266], [1450, 302], [1520, 334],
];
const PEAK = ridge(PEAK_KEYS, 5, 0.22, 3);
const PEAK_D = jagged(PEAK, 470);

/** Snowfield: everything above a ragged line, clipped to the massif. */
const SNOW_D = (() => {
  const rand = seeded(17);
  const pts: Pt[] = [];
  for (let x = 960, i = 0; x <= 1400; x += 20, i++) {
    // The snowline sits lower near the summit and drops in soft fingers (couloirs).
    const centre = 1 - Math.min(Math.abs(x - 1130) / 260, 1);
    const finger = i % 2 === 1 ? 14 + rand() * 22 : rand() * 6;
    pts.push([x, 206 + centre * 22 + finger * (0.35 + centre * 0.9)]);
  }
  let d = `M950 0L${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += `Q${f(x)} ${f(y)} ${f((x + nx) / 2)} ${f((y + ny) / 2)}`;
  }
  return `${d}L1410 0Z`;
})();

const MID_KEYS: Pt[] = [
  [L, 268], [90, 244], [200, 266], [330, 230], [450, 272], [560, 252],
  [700, 292], [820, 302], [930, 274], [1020, 290], [1120, 266], [1240, 284],
  [1340, 244], [1460, 266], [R, 238],
];
const MID = ridge(MID_KEYS, 23, 0.28, 4);

const HILL_KEYS: Pt[] = [
  [L, 334], [150, 320], [300, 344], [430, 360], [560, 368], [700, 362],
  [900, 368], [1040, 360], [1160, 352], [1300, 336], [1450, 322], [R, 336],
];
const HILLS = ridge(HILL_KEYS, 31, 0.12, 3);
const HILL_TREES = (() => {
  const rand = seeded(41);
  const out: string[] = [];
  for (let x = L + 10; x < R; x += 9 + rand() * 12) {
    const y = yAt(HILLS, x) + 3;
    const h = 8 + rand() * 12;
    const w = h * 0.42;
    out.push(`M${f(x - w / 2)} ${f(y)}L${f(x)} ${f(y - h)}L${f(x + w / 2)} ${f(y)}Z`);
  }
  return out.join("");
})();

const SHORE_Y = 400;

const LEFT_BANK: Pt[] = [
  [L, 366], [90, 372], [220, 392], [340, 420], [440, 452], [520, 492], [590, 540], [640, 600],
];
const RIGHT_BANK: Pt[] = [
  [990, 600], [1040, 528], [1100, 478], [1180, 446], [1280, 420], [1400, 398], [1520, 384], [R, 376],
];
const MEADOW: Pt[] = [
  [L, 578], [120, 568], [300, 578], [480, 598], [640, 590], [800, 572],
  [960, 552], [1100, 530], [1260, 510], [1420, 498], [R, 490],
];

const BANK_TREES = [
  ...forest(53, -20, 430, 15, (x) => yAt(LEFT_BANK, x), 30, 74),
  ...forest(59, 1130, 1630, 14, (x) => yAt(RIGHT_BANK, x), 26, 66),
].sort((a, b) => a.base - b.base);

const ISLAND_TREES = forest(67, 832, 920, 9, () => SHORE_Y + 22, 12, 26);

const NEAR_TREES = [
  ...forest(71, 10, 250, 58, (x) => yAt(MEADOW, x) + 20, 230, 330),
  ...forest(73, 1480, 1620, 52, (x) => yAt(MEADOW, x) + 24, 200, 290),
].sort((a, b) => a.base - b.base);

const SHIMMERS = (() => {
  const rand = seeded(83);
  const out: { x: number; y: number; w: number; h: number; o: number }[] = [];
  for (let i = 0; i < 26; i++) {
    const y = SHORE_Y + 14 + rand() * 150;
    const depth = (y - SHORE_Y) / 150;
    out.push({
      x: 380 + rand() * 760,
      y,
      w: 24 + rand() * 120 * (0.5 + depth),
      h: 1.2 + depth * 1.6,
      o: 0.45 + rand() * 0.45,
    });
  }
  return out;
})();

const FLOWER_COLOURS = ["#ffffff", "#ffffff", "#fffbea", "#f7e08a", "#f2cf5b", "#dccdf3", "#f3c6a5", "#ffffff"];

const FLOWERS = (() => {
  const rand = seeded(97);
  const out: { x: number; y: number; r: number; c: string }[] = [];
  for (let i = 0; i < 240; i++) {
    // Denser on the sunlit right-hand slope.
    const u = rand();
    const x = L + (u * 0.55 + u * u * 0.45) * (R - L);
    const top = yAt(MEADOW, x) + 10;
    const t = rand();
    const y = top + t * (H - top - 2);
    const depth = (y - top) / (H - top);
    out.push({ x, y, r: 1 + depth * 3.2 + rand() * 0.7, c: FLOWER_COLOURS[Math.floor(rand() * FLOWER_COLOURS.length)] });
  }
  return out;
})();

const GRASS = (() => {
  const rand = seeded(101);
  let dark = "";
  let light = "";
  for (let i = 0; i < 120; i++) {
    const x = L + rand() * (R - L);
    const top = yAt(MEADOW, x) + 8;
    const y = top + rand() * (H - top);
    const depth = (y - top) / (H - top);
    const h = 5 + depth * 14 + rand() * 4;
    const lean = (rand() - 0.5) * h * 0.8;
    const stroke = `M${f(x)} ${f(y)}q${f(lean * 0.3)} ${f(-h * 0.6)} ${f(lean)} ${f(-h)}`;
    if (rand() < 0.6) dark += stroke;
    else light += stroke;
  }
  return { dark, light };
})();

const FAR_D = jagged(FAR, 460);
const FAR_FACETS = facets(FAR_KEYS, FAR, 460);
const PEAK_FACETS = facets(PEAK_KEYS, PEAK, 470);
const MID_D = jagged(MID, 480);
const MID_FACETS = facets(MID_KEYS, MID, 480);
const HILLS_D = smooth(HILLS, 520);
const LEFT_BANK_D = smooth(LEFT_BANK);
const RIGHT_BANK_D = smooth(RIGHT_BANK);
const MEADOW_D = smooth(MEADOW);

/* ---------------- Component ---------------- */

type LandscapeProps = {
  className?: string;
  /** Prefix for the SVG gradient/filter ids. Must be unique per instance on a page. */
  idPrefix?: string;
};

/** A painted valley with mountains, a lake, pines and a flowering meadow. Purely decorative. */
export function Landscape({ className, idPrefix = "land" }: LandscapeProps) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={id("haze")} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fbe1cf" stopOpacity="0.85" />
          <stop offset="0.55" stopColor="#f3d9e8" stopOpacity="0.45" />
          <stop offset="1" stopColor="#f3d9e8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("far")} gradientUnits="userSpaceOnUse" x1="0" y1="160" x2="0" y2="330">
          <stop offset="0" stopColor="#efe6f6" />
          <stop offset="0.5" stopColor="#ddd6f2" />
          <stop offset="1" stopColor="#cdcaee" />
        </linearGradient>
        <linearGradient id={id("peak")} gradientUnits="userSpaceOnUse" x1="0" y1="120" x2="0" y2="360">
          <stop offset="0" stopColor="#e6dcf3" />
          <stop offset="1" stopColor="#bdbbe9" />
        </linearGradient>
        <linearGradient id={id("snow")} gradientUnits="userSpaceOnUse" x1="1000" y1="110" x2="1240" y2="290">
          <stop offset="0" stopColor="#fffafb" />
          <stop offset="0.6" stopColor="#fbeef3" />
          <stop offset="1" stopColor="#efe2f1" />
        </linearGradient>
        <linearGradient id={id("glow")} gradientUnits="userSpaceOnUse" x1="0" y1="110" x2="0" y2="300">
          <stop offset="0" stopColor="#f7c3d3" stopOpacity="0.75" />
          <stop offset="1" stopColor="#f7c3d3" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("mid")} gradientUnits="userSpaceOnUse" x1="0" y1="230" x2="0" y2="420">
          <stop offset="0" stopColor="#c6c0ea" />
          <stop offset="0.6" stopColor="#adb0e0" />
          <stop offset="1" stopColor="#9ea8d8" />
        </linearGradient>
        <linearGradient id={id("mist")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("far-shade")} gradientUnits="userSpaceOnUse" x1="0" y1="170" x2="0" y2="320">
          <stop offset="0" stopColor="#aea8de" stopOpacity="0.5" />
          <stop offset="1" stopColor="#aea8de" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("peak-shade")} gradientUnits="userSpaceOnUse" x1="0" y1="120" x2="0" y2="330">
          <stop offset="0" stopColor="#9a9ed8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#9a9ed8" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id={id("mid-shade")} gradientUnits="userSpaceOnUse" x1="0" y1="235" x2="0" y2="380">
          <stop offset="0" stopColor="#848dca" stopOpacity="0.42" />
          <stop offset="1" stopColor="#848dca" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("hills")} gradientUnits="userSpaceOnUse" x1="0" y1="320" x2="0" y2="410">
          <stop offset="0" stopColor="#a7b2d4" />
          <stop offset="0.45" stopColor="#8fa8a6" />
          <stop offset="1" stopColor="#6f8f7c" />
        </linearGradient>
        <linearGradient id={id("lake")} gradientUnits="userSpaceOnUse" x1="0" y1={SHORE_Y} x2="0" y2="600">
          <stop offset="0" stopColor="#ddd6ef" />
          <stop offset="0.22" stopColor="#f2d9e6" />
          <stop offset="0.5" stopColor="#f9e3df" />
          <stop offset="0.78" stopColor="#dbe4f2" />
          <stop offset="1" stopColor="#c6d7ee" />
        </linearGradient>
        <linearGradient id={id("reflect")} gradientUnits="userSpaceOnUse" x1="0" y1={SHORE_Y} x2="0" y2={SHORE_Y + 60}>
          <stop offset="0" stopColor="#6f8f7c" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#a7a9dc" stopOpacity="0.35" />
          <stop offset="1" stopColor="#c9c4ea" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("bank")} gradientUnits="userSpaceOnUse" x1="0" y1="370" x2="0" y2="600">
          <stop offset="0" stopColor="#a9bb6e" />
          <stop offset="0.45" stopColor="#7d9a52" />
          <stop offset="1" stopColor="#5f7f43" />
        </linearGradient>
        <linearGradient id={id("meadow")} gradientUnits="userSpaceOnUse" x1="0" y1="490" x2="0" y2="640">
          <stop offset="0" stopColor="#d6e08e" />
          <stop offset="0.4" stopColor="#bccd6b" />
          <stop offset="1" stopColor="#97b04f" />
        </linearGradient>
        <radialGradient id={id("sun")} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f1f3b8" stopOpacity="0.85" />
          <stop offset="1" stopColor="#f1f3b8" stopOpacity="0" />
        </radialGradient>

        {/* Brush edges + pigment wash + darker rim. Coarse version for distant shapes. */}
        <filter id={id("wash")} x="-4%" y="-12%" width="108%" height="124%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.011 0.028" numOctaves={3} seed={3} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={12} xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feTurbulence type="fractalNoise" baseFrequency="0.007 0.016" numOctaves={2} seed={11} result="mottle" />
          <feColorMatrix in="mottle" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.5 -0.66" result="lift" />
          <feComposite in="lift" in2="shape" operator="in" result="liftIn" />
          <feMorphology in="shape" operator="erode" radius={1.6} result="core" />
          <feComposite in="shape" in2="core" operator="out" result="rim" />
          <feColorMatrix in="rim" type="matrix" values="0.86 0 0 0 0  0 0.86 0 0 0  0 0 0.92 0 0  0 0 0 0.42 0" result="rimInk" />
          <feMerge>
            <feMergeNode in="shape" />
            <feMergeNode in="liftIn" />
            <feMergeNode in="rimInk" />
          </feMerge>
        </filter>
        {/* Finer version for the near ground. */}
        <filter id={id("wash-near")} x="-4%" y="-12%" width="108%" height="124%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.02 0.05" numOctaves={3} seed={7} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={9} xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves={2} seed={19} result="mottle" />
          <feColorMatrix in="mottle" type="matrix" values="0 0 0 0 0.98  0 0 0 0 1  0 0 0 0 0.85  0 0 0 1.4 -0.62" result="lift" />
          <feComposite in="lift" in2="shape" operator="in" result="liftIn" />
          <feMorphology in="shape" operator="erode" radius={1.4} result="core" />
          <feComposite in="shape" in2="core" operator="out" result="rim" />
          <feColorMatrix in="rim" type="matrix" values="0.78 0 0 0 0  0 0.8 0 0 0  0 0 0.78 0 0  0 0 0 0.6 0" result="rimInk" />
          <feMerge>
            <feMergeNode in="shape" />
            <feMergeNode in="liftIn" />
            <feMergeNode in="rimInk" />
          </feMerge>
        </filter>
        {/* Foliage and flower dabs: small, busy edges. */}
        {/* Soft-edged shading inside a wash. */}
        <filter id={id("blur")} x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="5 3" />
        </filter>
        <filter id={id("leaf")} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves={2} seed={29} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={4} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* Water: horizontally streaked displacement. */}
        <filter id={id("ripple")} x="-5%" y="-30%" width="110%" height="160%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.11" numOctaves={2} seed={37} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={14} xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feGaussianBlur in="shape" stdDeviation="3 0.6" />
        </filter>
        {/* Mist: big soft wisps. */}
        <filter id={id("mist-f")} x="-5%" y="-50%" width="110%" height="200%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.04" numOctaves={2} seed={43} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={40} xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feGaussianBlur in="shape" stdDeviation="6 3" />
        </filter>
        {/* Paper grain. */}
        <filter id={id("grain")} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={1} seed={53} result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.32  0 0 0 0 0.3  0 0 0 0 0.26  0.36 0 0 0 -0.12" />
        </filter>
        <clipPath id={id("massif")}>
          <path d={PEAK_D} />
        </clipPath>
      </defs>

      {/* Warm haze behind the ranges. */}
      <ellipse cx="800" cy="290" rx="860" ry="190" fill={url("haze")} />

      {/* Far range. */}
      <g filter={url("wash")}>
        <path d={FAR_D} fill={url("far")} />
        <g fill={url("far-shade")} filter={url("blur")}>
          {FAR_FACETS.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </g>

      {/* The snow peak. */}
      <g filter={url("wash")}>
        <g clipPath={url("massif")}>
          <path d={PEAK_D} fill={url("peak")} />
          <path d={SNOW_D} fill={url("snow")} />
          {/* Alpenglow on the sunlit face, cool shadow on the far face. */}
          <path d="M1130 118L1175 470L700 470L700 0L1130 0Z" fill={url("glow")} />
          <g fill={url("peak-shade")} filter={url("blur")}>
            {PEAK_FACETS.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          <path
            d="M1114 150Q1096 190 1084 236M1150 168Q1166 214 1178 262M1068 200Q1052 232 1042 268M1212 196Q1226 236 1236 272"
            stroke="#aeacdf"
            strokeWidth={7}
            strokeLinecap="round"
            opacity={0.4}
            fill="none"
            filter={url("blur")}
          />
        </g>
      </g>

      {/* Middle range. */}
      <g filter={url("wash")}>
        <path d={MID_D} fill={url("mid")} />
        <g fill={url("mid-shade")} filter={url("blur")}>
          {MID_FACETS.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </g>

      {/* Mist drifting between the ranges. */}
      <rect x={L} y="262" width={R - L} height="96" fill={url("mist")} filter={url("mist-f")} />

      {/* Misty forest hills on the far shore. */}
      <g filter={url("wash")}>
        <path d={HILLS_D} fill={url("hills")} />
        <path d={HILL_TREES} fill="#7c9a8e" opacity={0.75} />
      </g>

      {/* The lake, mirroring the sky. */}
      <path d={`M${L} ${SHORE_Y}Q400 395 800 401T${R} ${SHORE_Y}L${R} 640L${L} 640Z`} fill={url("lake")} />
      <g filter={url("ripple")}>
        <rect x={L} y={SHORE_Y - 2} width={R - L} height="64" fill={url("reflect")} />
        <g fill="#ffffff">
          {SHIMMERS.map((s, i) => (
            <rect key={i} x={f(s.x)} y={f(s.y)} width={f(s.w)} height={f(s.h)} rx={1} opacity={f(s.o)} />
          ))}
        </g>
        <g fill="#8b9ad0" opacity={0.25}>
          {SHIMMERS.slice(0, 10).map((s, i) => (
            <rect key={i} x={f(s.x + 40)} y={f(s.y + 7)} width={f(s.w * 0.7)} height={f(s.h * 0.8)} rx={1} />
          ))}
        </g>
      </g>
      <path
        d={`M${L} ${SHORE_Y + 1}Q400 396 800 402T${R} ${SHORE_Y + 1}`}
        stroke="#5d7d66"
        strokeWidth={3}
        fill="none"
        opacity={0.7}
        filter={url("leaf")}
      />

      {/* A small wooded island and its reflection. */}
      <g filter={url("leaf")}>
        <g opacity={0.22} transform={`translate(0 ${2 * (SHORE_Y + 36)}) scale(1 -1)`}>
          {ISLAND_TREES.map((t, i) => (
            <path key={i} d={t.full} fill={t.tone} />
          ))}
        </g>
        <path d="M818 432Q870 420 936 431Q880 438 818 432Z" fill="#6c8a55" />
        {ISLAND_TREES.map((t, i) => (
          <path key={i} d={t.full} fill={t.tone} />
        ))}
      </g>

      {/* Forested banks. */}
      <g filter={url("wash-near")}>
        <path d={LEFT_BANK_D} fill={url("bank")} />
        <path d={RIGHT_BANK_D} fill={url("bank")} />
      </g>
      <g filter={url("leaf")}>
        {BANK_TREES.map((t, i) => (
          <path key={i} d={t.full} fill={t.tone} />
        ))}
      </g>

      {/* Meadow. */}
      <g filter={url("wash-near")}>
        <path d={MEADOW_D} fill={url("meadow")} />
        <ellipse cx="1180" cy="560" rx="260" ry="34" fill={url("sun")} />
        <ellipse cx="520" cy="620" rx="300" ry="26" fill={url("sun")} />
        <ellipse cx="300" cy="600" rx="200" ry="20" fill="#86a346" opacity={0.3} />
        <ellipse cx="900" cy="628" rx="240" ry="18" fill="#86a346" opacity={0.28} />
      </g>

      {/* Tall pines framing the sides. */}
      <g filter={url("leaf")}>
        {NEAR_TREES.map((t, i) => (
          <g key={i}>
            <path d={t.full} fill={t.tone} />
            <path d={t.lit} fill="#5f8248" opacity={0.5} />
          </g>
        ))}
      </g>

      {/* Grass and flowers. */}
      <g filter={url("leaf")}>
        <path d={GRASS.dark} stroke="#6f8f3a" strokeWidth={1.5} strokeLinecap="round" fill="none" opacity={0.7} />
        <path d={GRASS.light} stroke="#e3ea9f" strokeWidth={1.3} strokeLinecap="round" fill="none" opacity={0.8} />
        {FLOWERS.map((p, i) => (
          <circle key={i} cx={f(p.x)} cy={f(p.y)} r={f(p.r)} fill={p.c} />
        ))}
      </g>

      {/* Paper grain over the painted ground. */}
      <rect
        x="0"
        y="380"
        width={W}
        height={H - 380}
        filter={url("grain")}
        style={{ mixBlendMode: "multiply" }}
      />
    </svg>
  );
}
