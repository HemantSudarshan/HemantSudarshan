/**
 * Valley: an original, hand-coded "painted" sunset valley.
 *
 * Everything is generated here: a warm gradient sky with a low sun, lavender ridges,
 * a quilt of fields in perspective, a winding river that catches the light, rolling
 * hills, a grassy foreground and two stands of pines. SVG filters (feTurbulence +
 * feDisplacementMap) wobble the edges and streak the fills so it reads as gouache.
 *
 * All geometry comes from a seeded PRNG and plain arithmetic, so the markup is identical
 * on the server and the client (no hydration mismatch). Purely decorative: aria-hidden.
 */

type Pt = readonly [number, number];

const W = 1600;
const H = 1000;
const SUN_X = 930;
const FLOOR_TOP = 498;

/** Deterministic PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Round to 0.1 and print, so path strings are short and stable. */
const f = (n: number) => String(Math.round(n * 10) / 10);

/** Catmull-Rom spline through points, as cubic Bezier segments. */
function curve(pts: readonly Pt[], move = true): string {
  let d = move ? `M${f(pts[0][0])} ${f(pts[0][1])}` : ` L${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    d +=
      ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)}` +
      ` ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)}` +
      ` ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/** A filled landform: smooth crest line closed down to below the bottom edge. */
function land(crest: readonly Pt[], bottom = H + 40): string {
  const first = crest[0];
  const last = crest[crest.length - 1];
  return `${curve(crest)} L${f(last[0])} ${bottom} L${f(first[0])} ${bottom} Z`;
}

const shift = (pts: readonly Pt[], dy: number, dx = 0): Pt[] => pts.map(([x, y]) => [x + dx, y + dy]);

/** Linear interpolation of a crest's height at x. */
function crestY(crest: readonly Pt[], x: number): number {
  if (x <= crest[0][0]) return crest[0][1];
  for (let i = 0; i < crest.length - 1; i++) {
    const [x1, y1] = crest[i];
    const [x2, y2] = crest[i + 1];
    if (x >= x1 && x <= x2) return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
  }
  return crest[crest.length - 1][1];
}

/* ---------------------------------------------------------------- ridges and hills */

const FAR_RIDGE: Pt[] = [
  [-60, 392], [120, 366], [290, 398], [430, 352], [600, 396], [760, 380], [880, 420],
  [1020, 404], [1180, 360], [1330, 392], [1470, 350], [1660, 388],
];
const MID_RIDGE: Pt[] = [
  [-60, 430], [160, 414], [330, 440], [520, 418], [700, 446], [860, 458], [1000, 452],
  [1150, 432], [1310, 448], [1480, 420], [1660, 440],
];
const FAR_HILLS: Pt[] = [
  [-60, 488], [180, 470], [400, 492], [620, 472], [800, 488], [940, 482], [1110, 474],
  [1300, 492], [1500, 468], [1660, 482],
];
const FLOOR: Pt[] = [
  [-60, 506], [300, 498], [700, 502], [1000, 497], [1300, 503], [1660, 498],
];
const LEFT_HILL: Pt[] = [
  [-60, 610], [110, 592], [300, 618], [470, 668], [590, 742], [650, 830], [668, 1040],
];
const RIGHT_HILL: Pt[] = [
  [1010, 1040], [1060, 880], [1170, 790], [1330, 728], [1500, 690], [1660, 676],
];
const FORE_LEFT: Pt[] = [
  [-60, 820], [120, 806], [300, 842], [450, 908], [560, 1040],
];
const FORE_RIGHT: Pt[] = [
  [1080, 1040], [1200, 948], [1360, 900], [1520, 884], [1660, 880],
];

/* ---------------------------------------------------------------- fields in perspective */

const FIELD_TONES = [
  "#a9b95f", "#8fa64c", "#c2bf6e", "#7d9843", "#d3c57c", "#9db55e", "#6f8c3c", "#b6b866", "#e1cf8d",
];

/** A circle as path data, so many discs can share one <path>. */
const disc = (x: number, y: number, r: number) =>
  `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;

/** Groups path data by a key (first-seen order), so each colour/width is one element. */
function merge(items: { key: string; d: string }[]): [string, string][] {
  const map = new Map<string, string[]>();
  for (const { key, d } of items) {
    const list = map.get(key);
    if (list) list.push(d);
    else map.set(key, [d]);
  }
  return Array.from(map, ([key, ds]) => [key, ds.join("")]);
}

function buildFields() {
  const rand = rng(11);
  const VPX = SUN_X + 10;
  const VPY = 470;
  const fills: { key: string; d: string }[] = [];
  const edges: { key: string; d: string }[] = [];
  let furrows = "";
  const hedges: { d: string; w: number }[] = [];
  let clumpsDark = "";
  let clumpsLit = "";
  let y = FLOOR_TOP;
  let h = 6;
  let row = 0;
  while (y < H) {
    const y2 = y + h;
    const k = (y2 - VPY) / (y - VPY);
    let x = -70 - rand() * 90 * (1 + row * 0.2);
    while (x < W + 70) {
      const w = (70 + rand() * 190) * (0.6 + row * 0.2);
      const xa = x - 1;
      const xb = x + w + 1;
      const xa2 = VPX + (xa - VPX) * k + (rand() - 0.5) * w * 0.12;
      const xb2 = VPX + (xb - VPX) * k + (rand() - 0.5) * w * 0.12;
      const fill = FIELD_TONES[Math.floor(rand() * FIELD_TONES.length)];
      const d = `M${f(xa)} ${f(y - 0.6)}L${f(xb)} ${f(y - 0.6)}L${f(xb2)} ${f(y2 + 0.6)}L${f(xa2)} ${f(y2 + 0.6)}Z`;
      fills.push({ key: fill, d });
      edges.push({ key: f(0.4 + row * 0.22), d });
      // Some fields get ploughed furrows that converge on the sun.
      if (row > 2 && rand() < 0.38) {
        const n = 3 + Math.floor(rand() * 4);
        for (let i = 1; i < n; i++) {
          const t = i / n;
          furrows += `M${f(xa + (xb - xa) * t)} ${f(y)}L${f(xa2 + (xb2 - xa2) * t)} ${f(y2)}`;
        }
      }
      x += w;
    }
    // Hedgerow along the row boundary, with a few tree clumps.
    if (row > 0) {
      const pts: Pt[] = [];
      for (let hx = -80; hx <= W + 80; hx += 160) pts.push([hx, y + (rand() - 0.5) * h * 0.25]);
      hedges.push({ d: curve(pts), w: 0.5 + row * 0.32 });
      const count = 2 + Math.floor(rand() * 4);
      for (let i = 0; i < count; i++) {
        const cx = rand() * W;
        const r = (1.1 + row * 0.8) * (0.7 + rand() * 0.5);
        const blobs = 4 + Math.floor(rand() * 4);
        const dir = cx < VPX ? 1 : -1;
        for (let j = 0; j < blobs; j++) {
          const br = r * (0.55 + rand() * 0.55);
          clumpsDark += disc(cx + (rand() - 0.5) * r * 3.2, y - br * 0.6 - rand() * r * 0.8, br);
        }
        clumpsLit += disc(cx + dir * r * 0.5, y - r * 1.1, r * 0.45);
      }
    }
    y = y2;
    h *= 1.27;
    row++;
  }
  return { fills: merge(fills), edges: merge(edges), furrows, hedges, clumpsDark, clumpsLit };
}

const FIELDS = buildFields();

/* ---------------------------------------------------------------- the river */

// [x, y, half-width] from the far bend near the sun down to the foreground.
const RIVER: [number, number, number][] = [
  [948, 500, 1], [990, 508, 1.8], [1024, 518, 2.8], [992, 532, 4.5], [912, 548, 6.5],
  [858, 568, 9.5], [876, 596, 13.5], [970, 628, 18.5], [1062, 668, 25], [1072, 724, 34],
  [990, 786, 47], [900, 852, 65], [856, 930, 90], [852, 1040, 122],
];

/**
 * Offsets the centre line across the current. Distances are measured on a ground plane
 * (y stretched by 1/FORESHORTEN), so sideways reaches look thin, like real perspective.
 */
function riverPath(scale: number): string {
  const FORESHORTEN = 0.42;
  const left: Pt[] = [];
  const right: Pt[] = [];
  RIVER.forEach(([x, y, w], i) => {
    const prev = RIVER[i - 1] ?? RIVER[i];
    const next = RIVER[i + 1] ?? RIVER[i];
    const tx = next[0] - prev[0];
    const ty = (next[1] - prev[1]) / FORESHORTEN;
    const len = Math.sqrt(tx * tx + ty * ty) || 1;
    const nx = -ty / len;
    const ny = (tx / len) * FORESHORTEN;
    left.push([x + nx * w * scale, y + ny * w * scale]);
    right.push([x - nx * w * scale, y - ny * w * scale]);
  });
  return `${curve(left)}${curve(right.reverse(), false)} Z`;
}

const RIVER_BODY = riverPath(1);
const RIVER_GLINT = riverPath(0.38);

/** Short horizontal ripples of reflected light, clipped to the river. */
function buildRipples() {
  const rand = rng(29);
  const out: { key: string; d: string }[] = [];
  for (let i = 0; i < 64; i++) {
    const y = 504 + rand() * (H - 504);
    let j = 0;
    while (j < RIVER.length - 2 && RIVER[j + 1][1] < y) j++;
    const [x1, y1, w1] = RIVER[j];
    const [x2, y2, w2] = RIVER[j + 1];
    const t = Math.min(Math.max((y - y1) / (y2 - y1), 0), 1);
    const cx = x1 + (x2 - x1) * t;
    const hw = w1 + (w2 - w1) * t;
    const len = hw * (0.4 + rand() * 1.4);
    const x = cx + (rand() - 0.5) * hw * 1.6 - len / 2;
    const depth = (y - 500) / (H - 500);
    // Width bucketed to 0.5 so ripples merge into a handful of paths.
    out.push({ key: String(Math.round((0.6 + depth * 2.6) * 2) / 2), d: `M${f(x)} ${f(y)}h${f(len)}` });
  }
  return merge(out);
}

const RIPPLES = buildRipples();

/* ---------------------------------------------------------------- foreground grass */

function buildGrass(crest: readonly Pt[], x0: number, x1: number, seed: number, n: number) {
  const rand = rng(seed);
  const out: { key: string; d: string }[] = [];
  const tones = ["#6f8a3a", "#86994a", "#a7a65c", "#5d7831", "#c1b46c"];
  for (let i = 0; i < n; i++) {
    const x = x0 + rand() * (x1 - x0);
    const top = crestY(crest, x) + 6;
    if (top >= H) continue;
    const y = top + rand() * (H - top);
    const near = (y - 780) / 220;
    const len = (8 + rand() * 20) * (0.6 + Math.max(near, 0));
    const lean = (rand() - 0.35) * len * 0.7;
    const tone = tones[Math.floor(rand() * tones.length)];
    const width = rand() < 0.5 ? "1.6" : "2.6";
    out.push({
      key: `${tone}|${width}`,
      d: `M${f(x)} ${f(y)}q${f(lean * 0.3)} ${f(-len * 0.6)} ${f(lean)} ${f(-len)}`,
    });
  }
  return out;
}

const GRASS = merge([
  ...buildGrass(FORE_LEFT, -40, 560, 21, 130),
  ...buildGrass(FORE_RIGHT, 1080, 1640, 37, 110),
]).map(([key, d]) => {
  const [color, width] = key.split("|");
  return { color, width, d };
});

/* ---------------------------------------------------------------- pines */

function pine(cx: number, base: number, h: number, w: number, rand: () => number): string {
  const tiers = Math.max(6, Math.round(h / 26)) + Math.floor(rand() * 4);
  const top = base - h;
  const step = (h * 0.86) / tiers;
  const side = (dir: 1 | -1) => {
    const pts: Pt[] = [];
    for (let i = 0; i < tiers; i++) {
      const t = (i + 1) / tiers;
      const y = top + step * i + step * 0.35;
      // Ragged silhouette: uneven branch lengths, an occasional short branch.
      const short = rand() < 0.22 ? 0.62 : 1;
      const spread = (w / 2) * (0.12 + 0.88 * t) * (0.72 + rand() * 0.5) * short;
      pts.push([cx + dir * spread * (0.18 + rand() * 0.24), y]);
      pts.push([cx + dir * spread * (0.78 + rand() * 0.1), y + step * (0.45 + rand() * 0.3)]);
      pts.push([cx + dir * spread, y + step * (0.85 + rand() * 0.45)]);
    }
    return pts;
  };
  const right = side(1);
  const left = side(-1).reverse();
  const trunk = Math.max(w * 0.035, 1.5);
  const lastY = top + step * tiers + step * 0.2;
  const pts: Pt[] = [
    [cx, top],
    ...right,
    [cx + trunk, lastY],
    [cx + trunk, base],
    [cx - trunk, base],
    [cx - trunk, lastY],
    ...left,
  ];
  return `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`;
}

type Tree = { d: string; rim: "left" | "right" };

function buildPines() {
  const rand = rng(5);
  const big: [number, number, number, number][] = [
    // [x, base, height, width]
    [44, 1010, 430, 210],
    [168, 1040, 560, 250],
    [300, 1030, 380, 170],
    [410, 1036, 290, 130],
    [556, 1040, 230, 100],
    [1150, 1040, 210, 92],
    [1300, 1036, 270, 124],
    [1430, 1030, 380, 176],
    [1560, 1040, 470, 210],
  ];
  const trees: Tree[] = big.map(([x, b, h, w]) => ({ d: pine(x, b, h, w, rand), rim: x < SUN_X ? "right" : "left" }));

  // Small, hazy pines along the mid hill crests.
  let small = "";
  const along = (crest: readonly Pt[], x0: number, x1: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + rand() * 0.8)) / n;
      const y = crestY(crest, x) + 6 + rand() * 10;
      const hh = 22 + rand() * 30;
      small += pine(x, y, hh, hh * 0.42, rand);
    }
  };
  along(LEFT_HILL, 20, 520, 9);
  along(RIGHT_HILL, 1150, 1600, 8);
  return { trees, small };
}

const PINES = buildPines();

/* ---------------------------------------------------------------- component */

type ValleyProps = {
  className?: string;
  /** Prefix for the SVG's internal ids, only needed if the art is rendered twice. */
  idPrefix?: string;
};

export function Valley({ className, idPrefix = "valley" }: ValleyProps) {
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
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2={FLOOR_TOP} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f6eef6" />
          <stop offset="0.3" stopColor="#f1dbe7" />
          <stop offset="0.58" stopColor="#f8d6c7" />
          <stop offset="0.82" stopColor="#f9c9a3" />
          <stop offset="1" stopColor="#fbd9ad" />
        </linearGradient>
        <radialGradient id={id("sun")} cx={SUN_X} cy="456" r="620" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff7e4" />
          <stop offset="0.12" stopColor="#ffe9c6" stopOpacity="0.95" />
          <stop offset="0.38" stopColor="#fbcfa4" stopOpacity="0.5" />
          <stop offset="1" stopColor="#f6c2ae" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id("lilac")} cx="1480" cy="300" r="640" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#cfd1f2" stopOpacity="0.85" />
          <stop offset="1" stopColor="#d9dbf6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id("rose")} cx="120" cy="300" r="560" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f2c2c6" stopOpacity="0.6" />
          <stop offset="1" stopColor="#f2dbe6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("far")} x1="0" y1="350" x2="0" y2="500" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#c4bddb" />
          <stop offset="1" stopColor="#e6cfd5" />
        </linearGradient>
        <linearGradient id={id("mid")} x1="0" y1="414" x2="0" y2="520" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ada9c9" />
          <stop offset="1" stopColor="#d8c2c4" />
        </linearGradient>
        <linearGradient id={id("hills")} x1="0" y1="466" x2="0" y2="560" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#b7ae8c" />
          <stop offset="1" stopColor="#a2a979" />
        </linearGradient>
        <linearGradient id={id("floor")} x1="0" y1={FLOOR_TOP} x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#bdb67c" />
          <stop offset="0.4" stopColor="#97a956" />
          <stop offset="1" stopColor="#6f8a3a" />
        </linearGradient>
        <linearGradient id={id("water")} x1="0" y1="500" x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fffbf1" />
          <stop offset="0.22" stopColor="#feebd0" />
          <stop offset="0.55" stopColor="#f4cfc2" />
          <stop offset="0.8" stopColor="#dcc0d6" />
          <stop offset="1" stopColor="#bfb8dd" />
        </linearGradient>
        <linearGradient id={id("mist")} x1="0" y1="440" x2="0" y2="600" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fde8d6" stopOpacity="0" />
          <stop offset="0.25" stopColor="#fde8d6" stopOpacity="0.62" />
          <stop offset="0.6" stopColor="#fbe2d2" stopOpacity="0.2" />
          <stop offset="1" stopColor="#fbe2d2" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("rim")} x1="0" y1="600" x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5b6f3a" stopOpacity="0" />
          <stop offset="1" stopColor="#4f6634" stopOpacity="0.5" />
        </linearGradient>
        <clipPath id={id("river")}>
          <path d={RIVER_BODY} />
        </clipPath>
        <radialGradient id={id("spill")} cx={SUN_X} cy="560" r="760" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffd9a6" stopOpacity="0.42" />
          <stop offset="1" stopColor="#ffd9a6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("hillL")} x1="0" y1="590" x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#9aab55" />
          <stop offset="1" stopColor="#5f7a31" />
        </linearGradient>
        <linearGradient id={id("hillR")} x1="0" y1="676" x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#94a752" />
          <stop offset="1" stopColor="#5b752e" />
        </linearGradient>
        <linearGradient id={id("fore")} x1="0" y1="800" x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#58722f" />
          <stop offset="1" stopColor="#34491f" />
        </linearGradient>
        <linearGradient id={id("pineR")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#223018" />
          <stop offset="0.5" stopColor="#36461f" />
          <stop offset="0.82" stopColor="#5e5430" />
          <stop offset="1" stopColor="#a6794a" />
        </linearGradient>
        <linearGradient id={id("pineL")} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#223018" />
          <stop offset="0.5" stopColor="#36461f" />
          <stop offset="0.82" stopColor="#5e5430" />
          <stop offset="1" stopColor="#a6794a" />
        </linearGradient>

        {/* Soft blur for clouds and the sun disc. */}
        <filter id={id("blur")} x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        {/* Gentle wobble for the far ridges. */}
        <filter id={id("haze")} x="-2%" y="-10%" width="104%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency="0.008 0.03" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="12" xChannelSelector="R" yChannelSelector="G" result="w" />
          <feGaussianBlur in="w" stdDeviation="0.8" />
        </filter>
        {/* Gouache: wobbly edges plus horizontal dark and light brush streaks inside the fills. */}
        <filter id={id("paint")} x="-3%" y="-5%" width="106%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.014 0.022" numOctaves="3" seed="7" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="11" xChannelSelector="R" yChannelSelector="G" result="wobble" />
          <feTurbulence type="fractalNoise" baseFrequency="0.005 0.06" numOctaves="2" seed="12" result="streak" />
          <feColorMatrix
            in="streak"
            type="matrix"
            values="0 0 0 0 0.16  0 0 0 0 0.2  0 0 0 0 0.06  0 0 0 2 -1.05"
            result="dark"
          />
          <feColorMatrix
            in="streak"
            type="matrix"
            values="0 0 0 0 0.93  0 0 0 0 0.9  0 0 0 0 0.62  0 0 0 -1.6 0.6"
            result="light"
          />
          <feComposite in="dark" in2="wobble" operator="in" result="darkIn" />
          <feComposite in="light" in2="wobble" operator="in" result="lightIn" />
          <feMerge>
            <feMergeNode in="wobble" />
            <feMergeNode in="darkIn" />
            <feMergeNode in="lightIn" />
          </feMerge>
        </filter>
        {/* Finer, stronger wobble for pine needles. */}
        <filter id={id("needles")} x="-10%" y="-5%" width="120%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05 0.08" numOctaves="3" seed="2" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="13" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* Paper grain over the whole painting. */}
        <filter id={id("grain")} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="9" stitchTiles="stitch" result="g" />
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0 0.12  1.7 0 0 0 -0.78" />
        </filter>
        {/* Water: only a slight wobble so the banks stay soft but the surface stays smooth. */}
        <filter id={id("ripple")} x="-5%" y="-2%" width="110%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency="0.02 0.05" numOctaves="2" seed="15" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>

      {/* Sky */}
      <rect width={W} height={H} fill={url("sky")} />
      <rect width={W} height={H} fill={url("rose")} />
      <rect width={W} height={H} fill={url("lilac")} />
      <rect width={W} height={H} fill={url("sun")} />
      <g filter={url("blur")} opacity="0.75">
        <ellipse cx="330" cy="230" rx="300" ry="16" fill="#efc3c3" />
        <ellipse cx="560" cy="286" rx="220" ry="10" fill="#f8d3bd" />
        <ellipse cx="1210" cy="198" rx="360" ry="20" fill="#e3cde3" />
        <ellipse cx="1330" cy="318" rx="240" ry="11" fill="#f0d0d6" />
        <ellipse cx="820" cy="350" rx="200" ry="8" fill="#fde0c4" />
      </g>
      <circle cx={SUN_X} cy="452" r="30" fill="#fff9ec" filter={url("blur")} />
      <circle cx={SUN_X} cy="452" r="17" fill="#fffdf6" />

      {/* Distant ridges */}
      <g filter={url("haze")}>
        <path d={land(FAR_RIDGE, 560)} fill={url("far")} opacity="0.85" />
        <path d={land(MID_RIDGE, 560)} fill={url("mid")} opacity="0.92" />
        <path d={land(FAR_HILLS, 600)} fill={url("hills")} />
      </g>

      {/* Valley floor: quilt of fields, hedgerows and the river */}
      <g filter={url("paint")}>
        <path d={land(FLOOR)} fill={url("floor")} />
        {FIELDS.fills.map(([fill, d]) => (
          <path key={fill} d={d} fill={fill} />
        ))}
        <g stroke="#5d7630" strokeOpacity="0.35" fill="none" strokeLinejoin="round">
          {FIELDS.edges.map(([width, d]) => (
            <path key={width} d={d} strokeWidth={width} />
          ))}
        </g>
        <path d={FIELDS.furrows} stroke="#6f8238" strokeOpacity="0.28" strokeWidth="1.2" fill="none" />
        <g stroke="#4a6428" strokeOpacity="0.55" fill="none" strokeLinecap="round">
          {FIELDS.hedges.map((h, i) => (
            <path key={i} d={h.d} strokeWidth={f(h.w)} />
          ))}
        </g>
        <path d={FIELDS.clumpsDark} fill="#3d5723" />
        <path d={FIELDS.clumpsLit} fill="#7f9a42" />
      </g>

      {/* The river, smooth and bright with the sky in it */}
      <g filter={url("ripple")}>
        <path d={RIVER_BODY} fill={url("water")} />
        <g clipPath={url("river")}>
          {/* Banks reflected as a dark rim, a bright channel down the middle, then ripples. */}
          <path d={RIVER_BODY} fill="none" stroke={url("rim")} strokeWidth="18" />
          <path d={RIVER_GLINT} fill="#fffdf6" opacity="0.55" />
          <g fill="none" stroke="#fffdf4" strokeOpacity="0.6" strokeLinecap="round">
            {RIPPLES.map(([width, d]) => (
              <path key={width} d={d} strokeWidth={width} />
            ))}
          </g>
        </g>
        <path d={RIVER_BODY} fill="none" stroke="#45602a" strokeOpacity="0.55" strokeWidth="2" />
      </g>

      {/* Haze over the far fields and a warm spill of light */}
      <rect y="440" width={W} height="200" fill={url("mist")} />
      <rect width={W} height={H} fill={url("spill")} />

      {/* Rolling hills, banded like brushwork */}
      <g filter={url("paint")}>
        <path d={land(LEFT_HILL)} fill={url("hillL")} />
        <path d={land(shift(LEFT_HILL, 34, -26))} fill="#7f9644" opacity="0.7" />
        <path d={land(shift(LEFT_HILL, 82, -60))} fill="#6c8639" opacity="0.65" />
        <path d={land(shift(LEFT_HILL, 140, -96))} fill="#5c762f" opacity="0.6" />
        <path d={curve(LEFT_HILL)} fill="none" stroke="#e2d38a" strokeWidth="5" strokeOpacity="0.5" />
        <path d={land(RIGHT_HILL)} fill={url("hillR")} />
        <path d={land(shift(RIGHT_HILL, 30, 24))} fill="#7c9442" opacity="0.7" />
        <path d={land(shift(RIGHT_HILL, 74, 56))} fill="#6a8438" opacity="0.65" />
        <path d={curve(RIGHT_HILL)} fill="none" stroke="#e0cf86" strokeWidth="4" strokeOpacity="0.45" />
      </g>
      <path d={PINES.small} fill="#4a6128" opacity="0.85" filter={url("needles")} />

      {/* Foreground meadow and grass */}
      <g filter={url("paint")}>
        <path d={land(FORE_LEFT)} fill={url("fore")} />
        <path d={land(FORE_RIGHT)} fill={url("fore")} />
        <g fill="none" strokeLinecap="round" opacity="0.75">
          {GRASS.map((g) => (
            <path key={`${g.color}${g.width}`} d={g.d} stroke={g.color} strokeWidth={g.width} />
          ))}
        </g>
      </g>

      {/* Pines, lit on the sun side */}
      <g filter={url("needles")}>
        {PINES.trees.map((t, i) => (
          <path key={i} d={t.d} fill={url(t.rim === "right" ? "pineR" : "pineL")} />
        ))}
      </g>

      {/* Paper grain */}
      <rect width={W} height={H} filter={url("grain")} opacity="0.24" style={{ mixBlendMode: "multiply" }} />
    </svg>
  );
}
