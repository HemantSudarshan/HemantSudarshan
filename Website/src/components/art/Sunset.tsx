import { useId } from "react";

/*
 * A painted meadow at sunset, drawn entirely in SVG.
 * Soft watercolour edges come from feTurbulence + feDisplacementMap, and the paper
 * mottling and grain from low/high frequency noise. All scatter (pines, grass,
 * flowers, stalks) is generated once at module load from a seeded PRNG, so the
 * server and client render identical markup.
 */

const W = 600;
const H = 800;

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

const r1 = (n: number) => Math.round(n * 10) / 10;

/** A stylised pine: jagged tiers down one side, a short trunk, and back up the other. */
function pinePath(x: number, base: number, h: number, w: number, rand: () => number) {
  const tiers = 5 + Math.floor(rand() * 3);
  const crown = h * 0.88;
  const top = base - h;
  const tierH = crown / tiers;
  const left: string[] = [];
  const right: string[] = [];
  for (let t = 1; t <= tiers; t++) {
    const y = top + tierH * t;
    const spread = (w / 2) * (0.22 + 0.78 * (t / tiers));
    const outerL = spread * (0.86 + rand() * 0.28);
    const outerR = spread * (0.86 + rand() * 0.28);
    left.push(`${r1(x - outerL)} ${r1(y)}`);
    right.push(`${r1(x + outerR)} ${r1(y)}`);
    if (t < tiers) {
      left.push(`${r1(x - outerL * 0.42)} ${r1(y - tierH * 0.12)}`);
      right.push(`${r1(x + outerR * 0.42)} ${r1(y - tierH * 0.12)}`);
    }
  }
  const trunk = Math.max(0.8, w * 0.05);
  const yCrown = r1(top + crown);
  return (
    `M${r1(x)} ${r1(top)} L${left.join(" L")} ` +
    `L${r1(x - trunk)} ${yCrown} L${r1(x - trunk)} ${r1(base)} L${r1(x + trunk)} ${r1(base)} L${r1(x + trunk)} ${yCrown} ` +
    `L${right.reverse().join(" L")} Z`
  );
}

type Pine = { d: string; tone: number };

function pineRow(seed: number, count: number, x0: number, x1: number, baseAt: (x: number) => number, hMin: number, hMax: number) {
  const rand = seeded(seed);
  const out: (Pine & { base: number })[] = [];
  for (let i = 0; i < count; i++) {
    const x = x0 + ((x1 - x0) * (i + rand() * 0.8)) / count;
    const base = baseAt(x) + rand() * 8;
    const h = hMin + (hMax - hMin) * rand();
    out.push({ d: pinePath(x, base, h, h * (0.38 + rand() * 0.1), rand), tone: rand(), base });
  }
  // Paint the furthest (highest base) first.
  return out.sort((a, b) => a.base - b.base);
}

const farPines = [
  ...pineRow(21, 12, -10, 150, (x) => 398 + x * 0.03, 9, 17),
  ...pineRow(22, 10, 455, 615, (x) => 404 - (x - 455) * 0.04, 9, 18),
];

const leftPines = pineRow(31, 11, -20, 175, (x) => 452 + Math.max(0, x - 40) * 0.36, 34, 74);
const rightPines = pineRow(32, 10, 470, 630, (x) => 446 + (640 - x) * 0.17, 30, 70);

type Blade = { kind: "blade"; y: number; d: string; color: string; width: number };
type Flower = { kind: "flower"; y: number; x: number; r: number; petal: string; heart: string | null };
type Stalk = { d: string; hx: number; hy: number; angle: number; tone: string };

const BLADE_TONES = ["#a8bb63", "#93ab55", "#7c9a46", "#68873b", "#557530", "#466528", "#c3c879"];

const meadow: (Blade | Flower)[] = (() => {
  const rand = seeded(7);
  const items: (Blade | Flower)[] = [];
  for (let i = 0; i < 440; i++) {
    const depth = Math.pow(rand(), 0.62); // 0 far, 1 near
    const y = 590 + depth * 228;
    const x = -14 + rand() * (W + 28);
    const h = (7 + depth * 92) * (0.5 + rand() * 0.8);
    const bend = (rand() - 0.5) * h * 0.7;
    const sunlit = rand() < 0.12;
    const idx = Math.min(5, Math.floor(depth * 5 + rand() * 1.4));
    items.push({
      kind: "blade",
      y,
      d: `M${r1(x)} ${r1(y)} Q${r1(x + bend * 0.25)} ${r1(y - h * 0.55)} ${r1(x + bend)} ${r1(y - h)}`,
      color: sunlit ? BLADE_TONES[6] : BLADE_TONES[idx],
      width: r1(0.8 + depth * 2.6),
    });
  }
  const petals: [string, string | null][] = [
    ["#fffaf0", "#f0c24a"],
    ["#fffaf0", "#f0c24a"],
    ["#fff6e8", "#e9a27c"],
    ["#f3cf55", null],
    ["#f3cf55", null],
    ["#eaa57f", null],
    ["#cbbff0", null],
  ];
  for (let i = 0; i < 110; i++) {
    const depth = Math.pow(rand(), 0.75);
    const y = 600 + depth * 196;
    const [petal, heart] = petals[Math.floor(rand() * petals.length)];
    items.push({
      kind: "flower",
      y,
      x: r1(-6 + rand() * (W + 12)),
      r: r1(1.3 + depth * 4 * (0.7 + rand() * 0.5)),
      petal,
      heart,
    });
  }
  // Flowers paint a little later than blades at the same depth so heads read above the grass.
  const z = (m: Blade | Flower) => (m.kind === "flower" ? m.y + 16 : m.y);
  return items.sort((a, b) => z(a) - z(b));
})();

const stalks: Stalk[] = (() => {
  const rand = seeded(13);
  const out: Stalk[] = [];
  for (let i = 0; i < 16; i++) {
    const leftSide = i % 2 === 0;
    const x = leftSide ? -8 + rand() * 96 : 512 + rand() * 96;
    const top = 548 + rand() * 96;
    const lean = (leftSide ? 1 : -1) * (6 + rand() * 18);
    const hx = x + lean;
    out.push({
      d: `M${r1(x)} ${H + 6} Q${r1(x + lean * 0.2)} ${r1((top + H) / 2)} ${r1(hx)} ${r1(top)}`,
      hx: r1(hx),
      hy: r1(top - 8),
      angle: r1(lean * 0.9),
      tone: rand() < 0.5 ? "#d8bf86" : "#c4a76c",
    });
  }
  return out;
})();

type SunsetProps = { className?: string };

/** Original painted sunset meadow. Decorative: always aria-hidden. */
export function Sunset({ className }: SunsetProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => `sunset-${uid}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2bd9f" />
          <stop offset="0.22" stopColor="#f6cdb9" />
          <stop offset="0.42" stopColor="#f1d2dc" />
          <stop offset="0.62" stopColor="#e4d5ef" />
          <stop offset="0.8" stopColor="#f8dfcf" />
          <stop offset="1" stopColor="#fbe7d6" />
        </linearGradient>
        <radialGradient id={id("glow")} cx="400" cy="318" r="310" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff6e2" stopOpacity="1" />
          <stop offset="0.12" stopColor="#fee9cb" stopOpacity="0.9" />
          <stop offset="0.36" stopColor="#f9d2bb" stopOpacity="0.45" />
          <stop offset="1" stopColor="#f2d4df" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("far")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bdb3e2" />
          <stop offset="0.55" stopColor="#d3c8ea" />
          <stop offset="1" stopColor="#ecdbe6" />
        </linearGradient>
        <linearGradient id={id("range")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a5a6d8" />
          <stop offset="0.6" stopColor="#c2bfe5" />
          <stop offset="1" stopColor="#e7d8e8" />
        </linearGradient>
        <linearGradient id={id("distant")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#97a9b4" />
          <stop offset="1" stopColor="#b9c4ae" />
        </linearGradient>
        <linearGradient id={id("lake")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbe3cf" />
          <stop offset="0.5" stopColor="#efd5e2" />
          <stop offset="1" stopColor="#d5d8f0" />
        </linearGradient>
        <linearGradient id={id("hillL")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6f8b52" />
          <stop offset="1" stopColor="#8ea661" />
        </linearGradient>
        <linearGradient id={id("hillR")} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6c8752" />
          <stop offset="1" stopColor="#93aa63" />
        </linearGradient>
        <linearGradient id={id("meadowA")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9cd7a" />
          <stop offset="0.25" stopColor="#adbf68" />
          <stop offset="1" stopColor="#8fa852" />
        </linearGradient>
        <linearGradient id={id("meadowB")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a3b860" />
          <stop offset="0.3" stopColor="#87a24d" />
          <stop offset="1" stopColor="#6a883b" />
        </linearGradient>
        <linearGradient id={id("meadowC")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7c9a45" />
          <stop offset="0.4" stopColor="#5f7e35" />
          <stop offset="1" stopColor="#44622a" />
        </linearGradient>
        <linearGradient id={id("pine")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4f6c3c" />
          <stop offset="1" stopColor="#334a2b" />
        </linearGradient>
        <linearGradient id={id("pineWarm")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#67804a" />
          <stop offset="1" stopColor="#3e5631" />
        </linearGradient>
        <radialGradient id={id("vignette")} cx="0.5" cy="0.42" r="0.78">
          <stop offset="0.55" stopColor="#3c3456" stopOpacity="0" />
          <stop offset="1" stopColor="#3c3456" stopOpacity="0.16" />
        </radialGradient>

        {/* Wobbly, brushed edges plus pale watercolour blooms inside each shape. */}
        <filter id={id("paint")} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.022 0.05" numOctaves="3" seed="4" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="9" xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.03" numOctaves="3" seed="8" result="fine" />
          <feColorMatrix
            in="fine"
            type="matrix"
            values="0 0 0 0 1  0 0 0 0 0.97  0 0 0 0 0.93  0.75 0 0 0 -0.36"
            result="bloom"
          />
          <feComposite in="bloom" in2="shape" operator="in" result="wash" />
          <feMerge>
            <feMergeNode in="shape" />
            <feMergeNode in="wash" />
          </feMerge>
        </filter>
        {/* Greens: the same brushed edge, sunlit blooms and a faint darker pigment pooling. */}
        <filter id={id("paintGreen")} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.022 0.05" numOctaves="3" seed="6" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="8" xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feTurbulence type="fractalNoise" baseFrequency="0.02 0.045" numOctaves="3" seed="12" result="fine" />
          <feColorMatrix
            in="fine"
            type="matrix"
            values="0 0 0 0 0.98  0 0 0 0 0.96  0 0 0 0 0.78  0.6 0 0 0 -0.3"
            result="sun"
          />
          <feColorMatrix
            in="fine"
            type="matrix"
            values="0 0 0 0 0.16  0 0 0 0 0.24  0 0 0 0 0.08  0 0.5 0 0 -0.26"
            result="pool"
          />
          <feComposite in="sun" in2="shape" operator="in" result="sunWash" />
          <feComposite in="pool" in2="shape" operator="in" result="poolWash" />
          <feMerge>
            <feMergeNode in="shape" />
            <feMergeNode in="poolWash" />
            <feMergeNode in="sunWash" />
          </feMerge>
        </filter>
        <filter id={id("cloud")} x="-25%" y="-120%" width="150%" height="340%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.009 0.06" numOctaves="3" seed="9" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="30" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur in="d" stdDeviation="2.4" />
        </filter>
        <filter id={id("soft")} x="-30%" y="-100%" width="160%" height="300%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
        <filter id={id("blur2")} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
        {/* Large, pale watercolour blooms across the sky. */}
        <filter id={id("bloom")} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.01" numOctaves="4" seed="5" result="n" />
          <feColorMatrix
            in="n"
            type="matrix"
            values="0 0 0 0 1  0 0 0 0 0.95  0 0 0 0 0.9  1.7 0 0 0 -0.8"
            result="light"
          />
          <feColorMatrix
            in="n"
            type="matrix"
            values="0 0 0 0 0.72  0 0 0 0 0.66  0 0 0 0 0.88  0 1.5 0 0 -0.74"
            result="shade"
          />
          <feMerge>
            <feMergeNode in="shade" />
            <feMergeNode in="light" />
          </feMerge>
        </filter>
        {/* Paper grain. */}
        <filter id={id("grain")} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" stitchTiles="stitch" result="g" />
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 0.32  0 0 0 0 0.27  0 0 0 0 0.22  0.55 0 0 0 -0.16" />
        </filter>
      </defs>

      {/* Sky */}
      <rect width={W} height={H} fill={url("sky")} />
      <rect width={W} height="470" fill={url("glow")} />
      <rect width={W} height="470" filter={url("bloom")} opacity="0.55" />

      {/* Clouds: lilac bodies, warm undersides lit by the low sun */}
      <g filter={url("cloud")}>
        <g fill="#c2bae6" opacity="0.5">
          <ellipse cx="150" cy="66" rx="120" ry="8" />
          <ellipse cx="236" cy="78" rx="70" ry="6" />
        </g>
        <g fill="#bcb3e3" opacity="0.85">
          <ellipse cx="438" cy="122" rx="96" ry="13" />
          <ellipse cx="486" cy="106" rx="54" ry="15" />
          <ellipse cx="452" cy="98" rx="28" ry="16" />
          <ellipse cx="372" cy="136" rx="68" ry="9" />
          <ellipse cx="540" cy="142" rx="56" ry="8" />
        </g>
        <g fill="#fad4c0" opacity="0.7">
          <ellipse cx="444" cy="134" rx="74" ry="5" />
          <ellipse cx="498" cy="120" rx="34" ry="5" />
        </g>
        <g fill="#c6bde8" opacity="0.8">
          <ellipse cx="92" cy="208" rx="86" ry="12" />
          <ellipse cx="148" cy="196" rx="46" ry="14" />
          <ellipse cx="40" cy="222" rx="64" ry="8" />
          <ellipse cx="196" cy="216" rx="44" ry="7" />
        </g>
        <g fill="#fbd8c4" opacity="0.65">
          <ellipse cx="110" cy="220" rx="70" ry="5" />
        </g>
        <g fill="#cdc2ea" opacity="0.65">
          <ellipse cx="548" cy="246" rx="72" ry="8" />
          <ellipse cx="596" cy="236" rx="42" ry="10" />
          <ellipse cx="300" cy="244" rx="54" ry="5" />
        </g>
      </g>

      {/* Sun, half set behind the far range */}
      <circle cx="400" cy="314" r="54" fill="#fff1d8" opacity="0.6" filter={url("soft")} />
      <circle cx="400" cy="314" r="25" fill="#fff6e6" />

      {/* Far mountains */}
      <g filter={url("paint")}>
        <path
          fill={url("far")}
          d="M-40 430 L-40 318 C-10 312 20 300 52 292 C80 285 100 270 124 262 C142 256 158 266 176 278 C196 291 214 296 236 292 C262 287 282 270 306 262 C322 257 338 268 356 284 C376 302 398 320 424 318 C452 316 470 296 498 284 C520 275 540 270 562 276 C590 284 612 296 640 302 L640 430 Z"
        />
        <path
          fill={url("range")}
          d="M-40 450 L-40 352 C0 344 30 334 62 338 C96 342 120 360 150 362 C182 364 200 342 232 336 C262 330 286 346 312 356 C336 365 352 372 380 368 C410 364 430 350 462 342 C492 334 520 340 548 352 C578 364 606 360 640 350 L640 450 Z"
        />
      </g>

      {/* Haze in the valley */}
      <ellipse cx="300" cy="392" rx="420" ry="30" fill="#fdf0e6" opacity="0.75" filter={url("soft")} />

      {/* Distant hills with a blue treeline */}
      <g filter={url("paint")}>
        <path
          fill={url("distant")}
          d="M-40 480 L-40 404 C40 396 90 388 150 394 C210 400 250 414 310 412 C370 410 420 396 480 394 C540 392 590 402 640 408 L640 480 Z"
        />
        <g fill="#8394ab" opacity="0.75">
          {farPines.map((p, i) => (
            <path key={i} d={p.d} />
          ))}
        </g>
      </g>

      {/* Lake catching the sunset */}
      <g filter={url("paint")}>
        <path
          fill={url("lake")}
          d="M110 434 C180 424 300 422 382 428 C440 432 486 440 470 454 C448 472 336 470 270 476 C214 481 146 490 104 480 C62 470 58 442 110 434 Z"
        />
      </g>
      <ellipse cx="400" cy="446" rx="9" ry="22" fill="#fff4e2" opacity="0.85" filter={url("blur2")} />
      <g stroke="#fffaf2" strokeLinecap="round" opacity="0.7">
        <path d="M168 444 h46" strokeWidth="1.4" />
        <path d="M250 452 h70" strokeWidth="1.2" />
        <path d="M352 438 h34" strokeWidth="1.2" />
        <path d="M140 468 h40" strokeWidth="1" />
        <path d="M300 464 h28" strokeWidth="1" />
        <path d="M416 452 h22" strokeWidth="1.4" />
      </g>

      {/* Mid hills with pines */}
      <g filter={url("paintGreen")}>
        <path
          fill={url("hillL")}
          d="M-40 570 L-40 452 C10 444 60 446 110 462 C150 475 180 492 220 500 C260 508 300 514 346 532 L346 570 Z"
        />
        <path
          fill={url("hillR")}
          d="M640 570 L640 440 C600 436 560 444 520 456 C480 468 450 476 410 486 C370 496 330 500 288 508 L288 570 Z"
        />
        {leftPines.map((p, i) => (
          <path key={`l${i}`} d={p.d} fill={p.tone > 0.6 ? url("pineWarm") : url("pine")} />
        ))}
        {rightPines.map((p, i) => (
          <path key={`r${i}`} d={p.d} fill={p.tone > 0.6 ? url("pineWarm") : url("pine")} />
        ))}
      </g>

      {/* Meadow, back to front */}
      <g filter={url("paintGreen")}>
        <path
          fill={url("meadowA")}
          d="M-40 820 L-40 540 C40 520 120 512 200 516 C290 521 360 508 440 500 C520 492 590 500 640 508 L640 820 Z"
        />
        <path
          fill={url("meadowB")}
          d="M-40 820 L-40 612 C60 590 150 584 250 596 C340 607 420 600 500 586 C560 576 610 580 640 586 L640 820 Z"
        />
        <path
          fill={url("meadowC")}
          d="M-40 820 L-40 692 C50 672 140 668 230 680 C320 692 420 694 510 676 C570 664 610 662 640 666 L640 820 Z"
        />
      </g>

      {/* Grass and wildflowers, layered by depth */}
      <g strokeLinecap="round" fill="none">
        {meadow.map((m, i) =>
          m.kind === "blade" ? (
            <path key={i} d={m.d} stroke={m.color} strokeWidth={m.width} />
          ) : (
            <g key={i} stroke="none">
              <circle cx={m.x} cy={r1(m.y)} r={m.r} fill={m.petal} />
              {m.heart ? <circle cx={m.x} cy={r1(m.y)} r={r1(m.r * 0.42)} fill={m.heart} /> : null}
            </g>
          ),
        )}
      </g>

      {/* Tall seed stalks framing the foreground */}
      <g>
        {stalks.map((s, i) => (
          <g key={i}>
            <path d={s.d} stroke="#8c8a4e" strokeWidth="1.3" fill="none" strokeLinecap="round" />
            <ellipse
              cx={s.hx}
              cy={s.hy}
              rx="2.6"
              ry="10"
              fill={s.tone}
              transform={`rotate(${s.angle} ${s.hx} ${s.hy})`}
            />
          </g>
        ))}
      </g>

      {/* Finish: vignette and paper grain */}
      <rect width={W} height={H} fill={url("vignette")} />
      <rect width={W} height={H} filter={url("grain")} opacity="0.5" style={{ mixBlendMode: "multiply" }} />
    </svg>
  );
}
