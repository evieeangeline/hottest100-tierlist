/**
 * Crayon-style doodles drawn with rough.js at build time.
 *
 * Every shape is seeded, so a build always draws the same picture, and each
 * function returns plain SVG path data, so the page ships no drawing code.
 * Shapes are drawn around a local origin: plants grow up from (0, 0).
 */
import rough from 'roughjs';
import type { Options } from 'roughjs/bin/core';

export type DoodlePath = { d: string; stroke: string; strokeWidth: number; fill?: string };
type Point = [number, number];

const gen = rough.generator();

/** Small seeded PRNG (mulberry32), so layouts are random-looking but stable. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const crayon = (seed: number, extra: Options = {}): Options => ({
  seed,
  roughness: 1.4,
  bowing: 1.2,
  disableMultiStroke: false,
  ...extra,
});

function paths(drawable: ReturnType<typeof gen.curve>): DoodlePath[] {
  return gen.toPaths(drawable).map((p) => ({
    d: p.d,
    stroke: p.stroke,
    strokeWidth: p.strokeWidth,
    fill: p.fill && p.fill !== 'none' ? p.fill : undefined,
  }));
}

/** A wavy stem from (0, 0) up to height h. Returns the points along it. */
function stem(h: number, rand: () => number, segments = 7): Point[] {
  const amp = 6 + rand() * 10;
  const phase = rand() * Math.PI * 2;
  return Array.from({ length: segments + 1 }, (_, i) => {
    const t = i / segments;
    return [Math.sin(t * 5 + phase) * amp * t, -h * t] as Point;
  });
}

/** Kelp: a wavy stem with scribble-filled leaves in pairs. */
export function kelp(h: number, color: string, seed: number): DoodlePath[] {
  const rand = rng(seed);
  const pts = stem(h, rand, 8);
  const out = paths(gen.curve(pts, crayon(seed, { stroke: color, strokeWidth: 4 })));
  pts.slice(1, -1).forEach(([x, y], i) => {
    for (const side of [-1, 1]) {
      if (rand() < 0.15) continue;
      const len = 26 + rand() * 22;
      const lift = 14 + rand() * 18;
      const tip: Point = [x + side * len, y - lift];
      const leaf: Point[] = [
        [x, y],
        [x + side * len * 0.45, y - lift * 0.1 - 8],
        tip,
        [x + side * len * 0.55, y - lift * 0.75 + 8],
        [x, y],
      ];
      out.push(
        ...paths(
          gen.curve(
            leaf,
            crayon(seed + i * 7 + side, {
              stroke: color,
              strokeWidth: 3,
              fill: color,
              fillStyle: 'hachure',
              hachureGap: 3.5,
              hachureAngle: side * 50,
              fillWeight: 1.6,
            }),
          ),
        ),
      );
    }
  });
  // A leaf at the top.
  const [tx, ty] = pts[pts.length - 1];
  out.push(
    ...paths(
      gen.curve(
        [
          [tx, ty],
          [tx - 8, ty - 18],
          [tx, ty - 38],
          [tx + 8, ty - 18],
          [tx, ty],
        ],
        crayon(seed + 99, { stroke: color, strokeWidth: 3, fill: color, fillStyle: 'hachure', hachureGap: 3.5 }),
      ),
    ),
  );
  return out;
}

/** Fern: a stem with short forked branches, outline only. */
export function fern(h: number, color: string, seed: number): DoodlePath[] {
  const rand = rng(seed);
  const pts = stem(h, rand, 9);
  const opts = (s: number) => crayon(s, { stroke: color, strokeWidth: 3.5 });
  const out = paths(gen.curve(pts, opts(seed)));
  pts.slice(1, -1).forEach(([x, y], i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const len = 22 + rand() * 26 * (1 - i / pts.length);
    const end: Point = [x + side * len, y - len * 0.8];
    out.push(...paths(gen.line(x, y, end[0], end[1], opts(seed + i))));
    // A little fork at the end of each branch.
    out.push(...paths(gen.line(end[0], end[1], end[0] + side * 9, end[1] - 3, opts(seed + i + 50))));
    out.push(...paths(gen.line(end[0], end[1], end[0] + side * 2, end[1] - 11, opts(seed + i + 80))));
  });
  return out;
}

/** Sea grass: a clump of tight zigzag lines. */
export function grass(h: number, color: string, seed: number): DoodlePath[] {
  const rand = rng(seed);
  const blades = 3 + Math.floor(rand() * 3);
  const out: DoodlePath[] = [];
  for (let b = 0; b < blades; b++) {
    const bx = (b - blades / 2) * 9;
    const bh = h * (0.55 + rand() * 0.45);
    const steps = Math.round(bh / 9);
    const pts: Point[] = Array.from({ length: steps + 1 }, (_, i) => [
      bx + (i % 2 === 0 ? -4 : 4) + (i / steps) * (rand() - 0.5) * 14,
      (-bh * i) / steps,
    ]);
    out.push(...paths(gen.curve(pts, crayon(seed + b, { stroke: color, strokeWidth: 3, roughness: 0.8 }))));
  }
  return out;
}

/** Coral: a branching sprig, a few levels deep. */
export function coral(size: number, color: string, seed: number): DoodlePath[] {
  const rand = rng(seed);
  const out: DoodlePath[] = [];
  const branch = (x: number, y: number, angle: number, len: number, depth: number) => {
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;
    out.push(...paths(gen.line(x, y, ex, ey, crayon(seed + out.length, { stroke: color, strokeWidth: 2 + depth }))));
    if (depth === 0) return;
    const spread = 0.45 + rand() * 0.35;
    branch(ex, ey, angle - spread, len * (0.6 + rand() * 0.15), depth - 1);
    branch(ex, ey, angle + spread, len * (0.6 + rand() * 0.15), depth - 1);
  };
  branch(0, 0, -Math.PI / 2, size * 0.4, 3);
  return out;
}

/** A bubble: a rough ring with a little highlight. */
export function bubble(r: number, color: string, seed: number): DoodlePath[] {
  return [
    ...paths(
      gen.circle(0, 0, r * 2, crayon(seed, { stroke: color, strokeWidth: Math.max(1.5, r / 6), roughness: 0.9 })),
    ),
    ...paths(
      gen.arc(0, 0, r * 1.2, r * 1.2, Math.PI * 1.1, Math.PI * 1.5, false, {
        seed: seed + 1,
        stroke: color,
        strokeWidth: Math.max(1.2, r / 8),
        roughness: 0.6,
      }),
    ),
  ];
}

/** A small fish, facing right. */
export function fish(len: number, color: string, seed: number): DoodlePath[] {
  const h = len * 0.45;
  const o = (s: number) => crayon(seed + s, { stroke: color, strokeWidth: 2, roughness: 1 });
  return [
    ...paths(gen.ellipse(0, 0, len, h, o(0))),
    ...paths(
      gen.polygon(
        [
          [-len / 2 + 2, 0],
          [-len / 2 - len * 0.35, -h * 0.55],
          [-len / 2 - len * 0.35, h * 0.55],
        ],
        o(1),
      ),
    ),
    ...paths(gen.circle(len * 0.25, -h * 0.1, 2.5, o(2))),
  ];
}

/** A four-point sparkle. */
export function sparkle(r: number, color: string, seed: number): DoodlePath[] {
  const k = r * 0.22;
  const pts: Point[] = [
    [0, -r],
    [k, -k],
    [r, 0],
    [k, k],
    [0, r],
    [-k, k],
    [-r, 0],
    [-k, -k],
  ];
  return paths(gen.polygon(pts, crayon(seed, { stroke: color, strokeWidth: 2.5, roughness: 0.7 })));
}

/** A rough scribbled underline, for headings. */
export function underline(w: number, color: string, seed: number): DoodlePath[] {
  const rand = rng(seed);
  const pts: Point[] = Array.from({ length: 7 }, (_, i) => [(w * i) / 6, (rand() - 0.5) * 6]);
  return paths(gen.curve(pts, crayon(seed, { stroke: color, strokeWidth: 5, roughness: 1.8 })));
}
