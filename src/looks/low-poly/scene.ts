/**
 * The game in low polygons: the same state as the sketch (art.ts), built out of polygons for gl.ts.
 * `draw` depends on what it is given and nothing else: its sparks and smoke come from the ticks of the run.
 */
import { BUG, COFFEE, COST, MOVED, SIGHT, SPRINT, bugX, settled, speed, turned } from "../../rules.ts";
import type { Obstacle, Perk, Pr, Visit } from "../../rules.ts";
import { FLAT, PAGES, TILES, WINDOWS, makeGl, mix, type Gl, type P } from "./gl.ts";
import type { Look, View } from "../view.ts";

const INK = 0x141a24,
  WHITE = 0xffffff,
  SKIN = 0xf0bd95,
  GREEN = 0x23a06f,
  BLUE = 0x2f6fe4,
  RED = 0xe0402a,
  GOLD = 0xffc93c,
  STEEL = 0x9aa3ad,
  PAPER = 0xf2f0e8,
  LANE = 30; // half the depth of the walkway
const DAY = { top: 0x2f78d0, low: 0xf6d9ae, haze: 0xd9cfc4, lamp: 0xe8f4ff, lit: 0.12, wall: [0x7f93b8, 0xb58e8a, 0x8a87a8], lane: 0xc9c4b4, side: 0x8d8778, sun: 0xfff2c4 },
  NIGHT = { top: 0x070b22, low: 0x7a3a78, haze: 0x3a2450, lamp: 0xffd477, lit: 0.26, wall: [0x2b3560, 0x43305e, 0x26405a], lane: 0x6d7488, side: 0x3b4157, sun: 0xf4ecd0 };

const some = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
/** A rectangle with its corners cut. */
const plate = (w: number, h: number, c: number): [number, number][] => {
  const [x, y] = [w / 2, h / 2];
  return [[-x, -y + c], [-x, y - c], [-x + c, y], [x - c, y], [x, y - c], [x, -y + c], [x - c, -y], [-x + c, -y]];
};
const star = (r: number, tips = 4, waist = 0.36): [number, number][] =>
  Array.from({ length: tips * 2 }, (_, i) => {
    const a = (i / tips) * Math.PI,
      k = i % 2 ? r * waist : r;
    return [Math.sin(a) * k, Math.cos(a) * k];
  });
const BOLT: [number, number][] = [[2, 8], [-5, -1], [-0.5, -1], [-2, -8], [5, 1], [0.5, 1]];

const makeModels = (g: Gl) => {
  const { within, face, box, lathe, slab, stick, label } = g;
  let n = 0; // the tick, still when nothing may loop
  const bob = (at: number) => Math.sin(n / 15 + at) * 1.5;
  const flame = (x: number, y: number, z: number, r: number, long: number, color: number) => {
    const k = 0.8 + 0.3 * some(Math.floor(n / 4) + x);
    stick([x, y, z], [x, y + long * k, z], r, color, 0.3, { glow: true, a: 0.85 });
    stick([x, y, z + r], [x, y + long * k * 0.55, z + r], r * 0.5, 0xfff0c0, 0.2, { glow: true });
  };
  const shoe = (x: number, y: number, z: number, color: number, a = 0) =>
    within(x, y, z, () => box(1.5, 0.3, 0, 10, 4.8, 5.6, color, {}, 0.75), { roll: a });

  // A head looks to +x; whoever wears it turns it to the eye.
  const head = (skin = SKIN) => {
    lathe([[4.5, -8], [8, -5.5], [9, 0], [8.3, 5], [5, 8.5]], skin, 8);
    box(9.2, -2, 0, 2.4, 2, 2.4, mix(skin, 0xc06040, 0.12));
  };
  const eyes = (x: number, y: number, look = 0, closed = false) => {
    for (const z of [-3.6, 3.6]) {
      if (!closed) box(x, y, z, 1, 4.6, 4, WHITE, { glow: true });
      box(x + 0.7, y - 0.3, z + look, 0.8, closed ? 1 : 2.6, closed ? 4 : 1.8, INK, { glow: true });
    }
  };

  const hero = (v: View) => {
    const { s } = v,
      cool = s.ai && !s.dead,
      scared = !cool && (s.lead < 30 || s.tokens < COST),
      air = !s.ground;
    const hoodie = GREEN,
      jean = 0x4a6fb8;
    const limb = (k: string, z: number, r: number, color: number, end: (x: number, y: number, a: number) => void) => {
      const [ax, ay, jx, jy, bx, by] = v.limbs[k]!.slice(1).split(/[ L]/).map(Number) as [number, number, number, number, number, number];
      stick([ax, -ay, z], [jx, -jy, z * 1.15], r, color, r * 0.9);
      stick([jx, -jy, z * 1.15], [bx, -by, z], r * 0.9, color, r * 0.75);
      end(bx, -by, Math.atan2(jy - by, jx - bx));
    };
    const step = (z: number) => (x: number, y: number) => shoe(x, y, z, PAPER, y > 4 ? -0.5 : 0);
    const palm = (z: number) => (x: number, y: number) => box(x, y, z, 4.6, 4.6, 4.4, SKIN);
    limb("leg1", -3.6, 3.1, mix(jean, 0, 0.25), step(-3.6));
    limb("leg2", 3.6, 3.1, jean, step(3.6));
    limb("arm1", -6.4, 2.7, mix(hoodie, 0, 0.25), palm(-6.4));
    limb("arm2", 6.4, 2.7, hoodie, palm(6.4));
    const lift = Number(v.limbs["leg1"]!.slice(1).split(/[ L]/)[1]) * -1 - 12;
    within(0, lift, 0, () => {
      lathe([[6, 10.5], [7.2, 13], [7, 22], [5.4, 27.5]], hoodie, 8, { to: 0x36bd86 });
      lathe([[7.4, 26], [6.6, 30], [4, 31]], mix(hoodie, 0, 0.18), 8);
      for (const z of [-1.6, 1.6]) stick([7, 24, z], [7.2, 19.5, z], 0.6, WHITE);
      if (s.ai) {
        for (const z of [-3.6, 3.6]) {
          within(-10.5, 20, z, () => lathe([[1.6, -8], [3.4, -6], [3.4, 5], [1.2, 9]], BLUE, 6));
          if (s.vy > 0) flame(-10.5, 12, z, 3, -17, BLUE);
        }
      }
      if (!air) {
        box(14, 16.6, 0, 11, 1.4, 12, 0xc9ced6);
        within(19.6, 17.2, 0, () => {
          box(0, 5, 0, 1.2, 10.5, 12, 0x8a94a3);
          box(-0.8, 5, 0, 0.5, 8.6, 10.4, 0x9fd0ff, { glow: true });
        }, { roll: -0.3 });
      }
      within(0.5, 36.5, 0, () => {
        head();
        lathe([[9.4, 2.5], [9.8, 5], [8.2, 9.4], [3.5, 11.2]], 0x6b4430, 8, { to: 0x8a5a3f });
        box(-6.5, -0.5, 0, 6, 8, 14.5, 0x5b3a29);
        // Messy, and all over the place.
        for (const [x, y, z, a, b, c] of [[4, 8, 3, 11, 9.5, 5], [2, 9, -3, 5, 14.5, -4], [-3, 9, 2, -6, 14, 4], [-6, 6, 0, -13, 9, 1], [-7, 1, 3, -13, -1, 4]] as const)
          stick([x, y, z], [a, b, c], 3, 0x6b4430, 0.4);
        for (const z of [-4, 4]) {
          box(8.9, 0.8, z, 1.4, 7, 7, INK);
          box(9.5, 0.8, z, 0.8, 5.4, 5.4, cool ? 0x4b9bff : WHITE, { glow: true });
          box(3.5, 1.4, z * 2.15, 10, 1.1, 0.8, INK);
        }
        if (!cool) eyes(9.7, 0.8, scared ? -0.9 : 0.4, !!s.dead || n % 400 > 388);
        box(8, -5.4, 0, 1.4, scared || s.dead ? 2.4 : 1, scared || s.dead ? 2.4 : 3.6, 0x9a4a36);
        if (scared || s.dead) within(3, 12 - ((n / 6) % 5), 10, () => lathe([[0.4, -3], [1.9, -1], [0.3, 4]], 0x6cc3f5, 5));
      }, { turn: 0.3 });
    });
  };

  const robot = ({ bot: { m, near, fed }, s }: View) => {
    const body = mix(BLUE, 0x7d1020, m),
      glow = mix(0xa9f0ff, 0xff3b26, m),
      lid = m * 5;
    slab(plate(32, 27, 6).map(([x, y]) => [x, y + 17.5]), -10, 10, body, {}, 0);
    slab(plate(27, 21, 4).map(([x, y]) => [x, y + 17.5]), 10, 12, mix(body, WHITE, 0.25));
    slab(plate(24.5, 18.5, 3).map(([x, y]) => [x, y + 17.5]), 12, 12.6, 0x0f1a2c, { glow: true });
    for (const d of [-1, 1]) {
      const [x, z] = [d * 5.5, 13];
      face([[x - 3.6, 16.5, z], [x - 3.6, 23 - (d > 0 ? lid : 0), z], [x + 3.6, 23 - (d < 0 ? lid : 0), z], [x + 3.6, 16.5, z]], glow, { glow: true });
      within(d * 17.5, 18, 0, () => box(0, 0, 0, 5, 12, 9, STEEL));
    }
    if (m > 0.62)
      for (let i = 0; i < 6; i++) {
        const x = i * 3 - 9;
        face([[x, 14.5, 13], [x + 3, 14.5, 13], [x + 1.5, 10, 13]], WHITE, { glow: true });
      }
    else if (fed) box(0, 12, 13, 9, 5.5, 0.5, glow, { glow: true });
    else for (const x of [-4, 0, 4]) box(x, x && m < 0.4 ? 13 : 12, 13, 4, 1.4, 0.5, glow, { glow: true });
    stick([0, 30, 0], [0, 39, 0], 1.1, STEEL);
    within(0, 41, 0, () => lathe([[1.5, -3.6], [3.8, 0], [1.5, 3.6]], glow, 6, { glow: true }));
    // The tie says who hired it.
    slab([[-3, 4], [3, 4], [1.6, 0], [4.4, -8], [0, -13], [-4.4, -8], [-1.6, 0]], 9, 12, RED);
    lathe([[5, 1], [9, 4]], STEEL, 7);
    if (!s.dead) flame(0, 2, 0, 5, -13 - near * 8, mix(0x3a8bff, 0xff5a2a, m));
    if (near)
      for (const [y, z] of [[22, 9], [9, 13]] as const) {
        const x = 18 + near * 26;
        stick([17, y, z], [x, y, z], 2.2, STEEL);
        for (const d of [-1, 1]) {
          stick([x, y, z], [x + 5, y + d * 6, z], 2.2, 0xc9ced6, 1.5);
          stick([x + 5, y + d * 6, z], [x + 11, y + d * 1.5, z], 1.5, 0xc9ced6, 0.3);
        }
      }
  };

  const bug = (at: number, tick: number) => {
    const back = Math.cos(tick / 22 + at) < 0,
      k = Math.sin(tick / 3) * 2.5;
    within(bugX(at, tick) + BUG / 2, 0, 0, () => {
      for (const z of [-1, 1])
        for (const i of [-1, 0, 1]) {
          const d = k * (i % 2 ? z : -z);
          stick([i * 5, 5, z * 4], [i * 6 + d, 5.5, z * 9], 1, INK);
          stick([i * 6 + d, 5.5, z * 9], [i * 6.5 + d, 0, z * 10], 1, INK, 0.5);
        }
      lathe([[7.8, 3], [8.6, 6], [7.4, 11.5], [4.4, 15.5], [1, 17]], RED, 9);
      for (const [x, y, z] of [[2, 12.5, 6], [-4, 9, 6.6], [4, 6.5, 7.4], [-2, 14.8, 3], [-1, 12, -6]] as const) box(x, y, z, 3.4, 3.4, 2.6, INK);
      within(8, 9, 0, () => {
        lathe([[2.5, -5], [5, -1], [4.5, 3], [2, 5]], 0x2a2f3a, 7);
        for (const z of [-2.2, 2.2]) {
          box(4.2, 0.8, z, 1.4, 3.8, 3.4, WHITE, { glow: true });
          box(5, 0.6, z, 0.6, 1.8, 1.6, RED, { glow: true });
          stick([1, 4, z], [5, 10, z * 2.2], 0.7, INK);
        }
      });
    }, { turn: back ? Math.PI - 0.5 : 0.5 });
  };

  /** A calendar event hanging from the sky, flush with its box. */
  const sign = (x: number, w: number, b: number, title: string, color: number) =>
    within(x + w / 2, b, 0, () => {
      box(0, 350, -13, w, 700, 26, color, { to: mix(color, WHITE, 0.2) });
      box(-w / 2 + 3, 350, 0.4, 6, 700, 1, mix(color, 0x6a3010, 0.45));
      box(0, 1.5, 0.3, w, 3, 1, mix(color, 0x6a3010, 0.45));
      for (let i = 1; i < 14; i++) box(3, 48 + i * 22, 0.2, w - 14, 1.6, 0.8, mix(color, 0x6a3010, 0.3));
      for (const [i, shirt] of [0x4a6fa8, 0x9a6bff, 0xe07a3a].entries())
        within(i * 17 - 14, 26, 2, () => {
          box(0, 0, 0, 12, 9, 5, shirt, {}, 0.65);
          within(0, 9, 0, () => lathe([[2.6, -4.5], [4.4, -1], [4.2, 2], [2, 4.6]], SKIN, 7));
          box(0, 13, -0.5, 7, 2.6, 6, [0x5b3a29, INK, GOLD][i]!);
        });
      label(title, 2, 12, 3, INK, { size: 14, edge: false });
    });

  const legacy = () => {
    box(13, 3.5, 0, 26, 7, 22, 0xd9cda8);
    box(20.5, 3.5, 11.2, 3, 2, 0.6, n % 60 < 30 ? RED : 0x5a1a12, { glow: true });
    box(8, 3.5, 11.2, 9, 1, 0.6, INK);
    box(13, 18.5, 0, 25, 23, 18, 0xe3d9be, { to: 0xf2ead2 });
    box(13, 19, -10, 17, 16, 8, 0xc4b88f);
    box(13, 20, 9.3, 20, 16, 1, 0x8c8262);
    box(13, 20, 10, 17.5, 13.5, 0.8, 0x12301f, { glow: true });
    for (const [a, b] of [[[7, 24], [10, 21.5]], [[10, 21.5], [7, 19]]] as const) stick([...a, 10.8], [...b, 10.8], 0.9, 0x59e08a, 0.9, { glow: true });
    if (n % 60 < 30) box(14.5, 18, 10.8, 5, 1.6, 0.4, 0x59e08a, { glow: true });
  };
  const prod = () => {
    box(11, 30, 0, 22, 60, 22, 0x4c5866, { to: 0x66747f });
    for (let i = 0; i < 4; i++) {
      const y = 8 + i * 14.3;
      box(11, y, 11, 18, 11.5, 1.6, INK);
      box(14, y + 2.4, 12, 8, 1.4, 0.8, STEEL);
      box(14, y - 2, 12, 8, 1.4, 0.8, STEEL);
      box(5.5, y + 2, 12.2, 3, 3, 0.8, some(i + Math.floor(n / 12)) > 0.4 ? 0xff4a2e : 0x5a1a12, { glow: true });
    }
    for (const [x, z, r, l] of [[5, 4, 5, 15], [12, 0, 6, 21], [18, 5, 4.5, 13]] as const) flame(x, 59, z, r, l, 0xff7a1e);
  };
  const debt = () => {
    for (const [x, y, w, d, c] of [[13.5, 0, 27, 26, 0xc89a63], [39.5, 0, 25, 24, 0xb98650], [15, 12, 24, 20, 0xb98650], [38, 12, 22, 22, 0xc89a63]] as const) {
      box(x, y + 6, 0, w - 0.6, 11.8, d, c, { to: mix(c, WHITE, 0.12) });
      box(x + 6, y + 6, 0, 4, 12, d + 0.5, 0xe9d6ac);
    }
    label("TODO", 13, 18, 13, WHITE, { size: 10 });
    label("HACK", 39, 6, 14, 0xffe66b, { size: 10 });
  };

  /** A pull request, around its middle; three of them make a pile. */
  const chip = (count: number, fake = false) => {
    const w = count > 1 ? 62 : 42,
      color = count > 1 ? BLUE : GREEN,
      block = (x: number, y: number, z: number, c: number) =>
        within(x, y, z, () => slab(plate(w, 22, 5), -5, 5, c, {}, 2.5));
    if (count > 1) {
      block(7, 7, -11, mix(color, 0, 0.3));
      block(3.5, 3.5, -5.5, mix(color, 0, 0.15));
    }
    if (fake) {
      const d = Math.floor(n / 10) % 2 ? 4 : 2.5;
      within(-d, -1.5, -4, () => slab(plate(w, 22, 5), -2, 2, 0xff4d6d, { glow: true }));
      within(d, 1.5, -4, () => slab(plate(w, 22, 5), -2, 2, 0x35d6e8, { glow: true }));
    }
    block(0, 0, 0, color);
    // The branch that comes back.
    const x = -w / 2 + 9,
      z = 5.6,
      white = { glow: true };
    stick([x, -5, z], [x, 5, z], 0.9, WHITE, 0.9, white);
    stick([x + 7, -5, z], [x + 7, 2, z], 0.9, WHITE, 0.9, white);
    stick([x + 7, 2, z], [x + 2, 5.5, z], 0.9, WHITE, 0.9, white);
    for (const [a, b] of [[0, 5], [0, -5], [7, -5]] as const) box(x + a, b, z + 0.6, 4, 4, 1, WHITE, white);
    if (fake) {
      label("P", 5, 0, 7, WHITE, { size: 14 });
      label("R", 14, 0, 7, WHITE, { size: 14, flip: true });
      for (const [a, b, r] of [[20, 13, 9], [-20, -10, 6.5]] as const)
        within(a, b, 9, () => slab(star(r), -1, 1.5, 0xffd84d, { glow: true }), { turn: Math.sin(n / 14 + a) * 0.9 });
    } else label(count > 1 ? `PR ×${count}` : "PR", count > 1 ? 9 : 8, 0, 7, WHITE, { size: 14 });
  };
  const coin = () => {
    within(0, 0, 0, () => slab(star(13.5, 5, 0.97), -2.5, 2.5, GOLD, {}, 1.5));
    slab(BOLT, -3.4, 3.4, 0x3d63c9);
  };
  // Each around the middle of its box, 24 by 18.
  const perk: Record<Perk, () => void> = {
    coffee: () => {
      within(-2.5, -1, 0, () => {
        lathe([[7, -9.5], [9, -7], [9.8, 10]], PAPER, 8);
        within(0, 10.2, 0, () => lathe([[8.6, 0], [8.4, 0.5]], 0x8a5a2b, 8));
      });
      for (const [a, b] of [[[6, 6], [13, 5]], [[13, 5], [13, -2]], [[13, -2], [6, -4]]] as const) stick([...a, 0], [...b, 0], 1.7, PAPER);
      slab([[0, -4], [-4, 0], [-3, 3], [0, 1.6], [3, 3], [4, 0]].map(([x, y]) => [x! - 2.5, y!]), 8, 10.6, RED);
      for (const x of [-6, 1]) stick([x, 12, 0], [x + Math.sin(n / 14 + x) * 3, 23, 0], 1.6, WHITE, 0.6, { glow: true, a: 0.45 });
    },
    tokens: () => within(0, 0, 0, coin, { turn: Math.sin(n / 22) * 1.1 }),
    review: () => {
      slab(plate(30, 22, 4), -4, 4, PAPER, {}, 1.5);
      slab([[-6, -10], [-6, -18], [3, -10]], -3, 3, PAPER);
      for (const [y, w] of [[6, 13], [1, 9], [-4, 8]] as const) box(-11 + w / 2, y, 4.4, w, 1.8, 0.8, STEEL);
      within(8, -2, 6, () => {
        slab(star(8.5, 5, 0.95), -2, 2, GREEN);
        stick([-4, 0, 3], [-1, -3.5, 3], 1.3, WHITE, 1.3, { glow: true });
        stick([-1, -3.5, 3], [4.5, 3.5, 3], 1.3, WHITE, 1.3, { glow: true });
      });
    },
    fake: () => chip(1, true),
    // Pages without end, under a warning sign.
    context: () => {
      for (const [x, y, z, a] of [[5, 5, -6, -0.2], [1, 3, -2, 0.14], [-5, -1, 2, 0]] as const)
        within(x, y, z, () => box(0, 0, 0, 19, 25, 2.4, PAPER), { roll: a });
      for (const y of [1, -3, -7]) box(-6, y, 3.6, 12, 1.6, 0.6, STEEL);
      slab([[-5.5, 18], [2.5, 5], [-13.5, 5]], 3, 7, RED);
      box(-5.5, 11.5, 7.4, 2, 5, 0.6, WHITE, { glow: true });
      box(-5.5, 7.2, 7.4, 2, 2, 0.6, WHITE, { glow: true });
    },
  };

  const crew: Record<Visit["kind"], () => void> = {
    // On a hovering scooter, wand in hand: that is how a PR gets its magic.
    vibe: () => {
      const shirt = 0x9a6bff,
        baggy = 0xefe0bd;
      box(-3, -1.5, 0, 37, 4, 10, STEEL);
      for (const x of [-18, 16]) within(x, -5, 0, () => slab(star(5.8, 6, 0.9), -3, 3, INK), { roll: -n / 10 });
      flame(-22, -2, 0, 3, -10, shirt);
      stick([15, -2, 0], [20, 32, 0], 1.6, STEEL);
      stick([20, 32, -7], [20, 32, 7], 1.4, INK);
      for (const [a, b, c, z] of [[[-2, 17], [-9, 12], [-10, 5], -4], [[1, 17], [8, 11], [4, 5], 4]] as const) {
        stick([...a, z], [...b, z], 3.4, baggy);
        stick([...b, z], [...c, z], 3.4, baggy, 3);
        shoe(c[0], 3, z, RED);
      }
      lathe([[7.5, 13], [7.6, 20], [5.8, 34]], shirt, 8);
      stick([2, 30, -6], [19, 32, -6], 2.6, mix(shirt, 0, 0.25));
      stick([-2, 30, 6], [-13, 26, 9], 2.6, shirt);
      stick([-13, 26, 9], [-19, 32, 9], 2.6, shirt);
      box(-19, 33, 9, 4.6, 4.6, 4.6, SKIN);
      stick([-18, 31, 9], [-25, 43, 9], 1, 0x4a2f20);
      within(-26, 45, 9, () => slab(star(9), -1.5, 1.5, 0xffd84d, { glow: true }), { roll: n / 20 });
      within(0, 42, 0, () => {
        head();
        lathe([[9.6, 3], [9.4, 7], [6.5, 11]], 0xff8a3d, 8);
        box(-11, 4, 0, 9, 1.8, 12, 0xff8a3d);
        for (const z of [-3.8, 3.8]) box(9, 1, z, 1.6, 4, 6.4, INK);
        box(9, 2.4, 0, 1.6, 1.4, 4, INK);
        box(8.6, -5, 0, 1.4, 2, 6, WHITE, { glow: true });
        for (const z of [-9.4, 9.4]) box(-1, 0, z, 6, 7.5, 3, RED);
        stick([-1, 3, -9.4], [-1, 12, -5], 1.2, INK);
        stick([-1, 12, -5], [-1, 12, 5], 1.2, INK);
        stick([-1, 12, 5], [-1, 3, 9.4], 1.2, INK);
      }, { turn: 0.35 });
    },
    // Never leaves the leather armchair, which flies.
    exec: () => {
      const suit = 0x3a5290,
        wood = 0x8a4b35;
      for (const x of [-8, 8]) flame(x, -6, 0, 4, -15, 0xff7a1e);
      box(0, -3, 0, 24, 3, 14, INK);
      stick([0, -3, 0], [0, 9, 0], 2.2, STEEL);
      box(-1, 11, 0, 27, 6.5, 24, wood);
      within(-12, 26, 0, () => box(0, 0, 0, 7, 32, 24, wood, { to: 0xa9614a }, 0.9), { roll: 0.08 });
      for (const z of [-12.5, 12.5]) box(-1, 19, z, 18, 4, 4, mix(wood, 0, 0.2));
      for (const [z, foot] of [[-4, 5], [4, 10]] as const) {
        stick([-1, 16, z], [13, 17, z], 3.3, suit);
        stick([13, 17, z], [15, foot, z], 3, suit);
        shoe(16, foot - 2, z, INK);
      }
      lathe([[7.5, 13], [8, 20], [6.6, 31]], suit, 8);
      box(6.4, 26, 0, 3, 9, 5, WHITE);
      box(7.6, 24.5, 0, 2, 11, 2.4, RED);
      stick([-1, 28, -7], [13, 27, -8], 2.7, mix(suit, 0, 0.2));
      stick([-1, 28, 7], [-3, 22, 13], 2.7, suit);
      stick([-3, 22, 13], [2, 37, 11], 2.7, suit);
      box(2, 39, 11, 3, 11, 3, INK);
      within(0, 40, 0, () => {
        head();
        lathe([[9.5, 3.5], [9.6, 7], [6, 11]], 0xd5d9df, 8);
        box(-6, 0, 0, 6.5, 9, 15, 0xd5d9df);
        eyes(9, 1, 0.3);
        box(8.6, -5, 0, 1.4, 2.4, 7, WHITE, { glow: true });
      }, { turn: 0.3 });
    },
  };

  return {
    /** Sets the tick the loops follow. */ at: (tick: number) => (n = tick),
    hero,
    robot,
    bug,
    sign,
    obstacle: { legacy, prod, debt },
    chip,
    coin,
    perk,
    crew,
    bob,
  };
};

/** The renderer, or nothing where WebGL is missing. */
export function makeLowPoly(canvas: HTMLCanvasElement): Look | undefined {
  const g = makeGl(canvas);
  if (!g) return;
  const { within, face, box, slab, stick, pane, label, lathe, over } = g,
    models = makeModels(g);

  const city = (v: View, sky: typeof DAY) => {
    const { cam, W, H, under } = v,
      top = H - under;
    pane(cam, 60, W, top - 60, -2500, sky.low, { to: sky.low, a: 1 });
    const strip = (y0: number, y1: number, a: number, b: number) =>
      face([[cam - 6 * W, y0, -2400], [cam + 7 * W, y0, -2400], [cam + 7 * W, y1, -2400], [cam - 6 * W, y1, -2400]], a, { glow: true, to: b, mode: FLAT });
    // At that depth a unit is a tenth of itself on screen.
    const far = (y: number) => 100 + (y - 100) * 10.23;
    strip(far(-under - 5), far(70), sky.haze, sky.low);
    strip(far(70), far(top + 5), sky.low, sky.top);
    const sunX = cam + W * 0.7,
      sunY = Math.min(top - 45, 185);
    within(sunX + W * 0.2 * 9.2, far(sunY), -2350, () => slab(star(190, 7, 0.98), 0, 1, sky.sun, { glow: true }));
    if (v.dark)
      for (let i = 0; i < 40; i++) {
        const y = 90 + some(i) * (top - 90);
        pane(cam + some(i + 50) * W, y, 1.2, 1.2, -2380, 0xdfe6ff);
      }
    // Three rows of towers: the further, the slower.
    for (const [row, z, gap] of [[0, -820, 150], [1, -480, 120], [2, -230, 135]] as const) {
      const reach = (W / 2) * (1 - z / 260) + gap,
        mid = cam + W / 2;
      for (let i = Math.floor((mid - reach) / gap); i * gap < mid + reach; i++) {
        const r = some(i * 3 + row * 71),
          q = some(i * 7 + row * 13),
          w = gap * (0.5 + q * 0.32),
          h = 60 + r * [520, 270, 60][row]! - [0, 40, 95][row]!,
          x = i * gap + r * 25,
          low = -420,
          color = sky.wall[(i * 5 + row) % 3 < 0 ? 0 : (((i * 5 + row) % 3) + 3) % 3]!,
          seed = (((i * 31) % 97) + 97) * 7;
        const wall = (a: P, b: P, long: number) =>
          face([[a[0], low, a[2]], [b[0], low, b[2]], [b[0], h, b[2]], [a[0], h, a[2]]], color, {
            mode: WINDOWS,
            uv: [[seed, 0], [seed + long / 13, 0], [seed + long / 13, (h - low) / 17], [seed, (h - low) / 17]],
          }, [x + w / 2, 0, z - 40]);
        wall([x, 0, z], [x + w, 0, z], w);
        if (x + w < mid) wall([x + w, 0, z], [x + w, 0, z - 80], 80);
        if (x > mid) wall([x, 0, z], [x, 0, z - 80], 80);
        if (h < 100) face([[x, h, z], [x + w, h, z], [x + w, h, z - 80], [x, h, z - 80]], mix(color, WHITE, 0.15), {}, [x, low, z]);
        if (q > 0.55) stick([x + w / 2, h, z - 30], [x + w / 2, h + 40, z - 30], 2.5, color, 1);
        if (q > 0.55 && row < 2) box(x + w / 2, h + 42, z - 30, 6, 6, 6, RED, { glow: true });
      }
    }
  };

  /** The walkway, slab by slab, cut open where a conflict is. */
  const walkway = (v: View, sky: typeof DAY, items: Obstacle[]) => {
    const from = v.cam - 60,
      to = v.cam + v.W + 60,
      holes = items.filter((i) => i.kind === "conflict");
    const stretch = (a: number, b: number) => {
      for (let i = Math.floor(a / 40); i * 40 < b; i++) {
        const l = Math.max(a, i * 40),
          r = Math.min(b, i * 40 + 40),
          line = i * 40 >= SPRINT && (i * 40) % SPRINT === 0,
          uv: [number, number][] = [[l / 40, 0], [r / 40, 0], [r / 40, 1.5], [l / 40, 1.5]];
        if (r <= l) continue;
        face([[l, 0, LANE], [r, 0, LANE], [r, 0, -LANE], [l, 0, -LANE]], sky.lane, { mode: TILES, uv }, [l, -9, 0]);
        face([[l, -5, LANE], [r, -5, LANE], [r, 0, LANE], [l, 0, LANE]], mix(sky.lane, WHITE, 0.35));
        face([[l, -20, LANE - 1], [r, -20, LANE - 1], [r, -5, LANE - 1], [l, -5, LANE - 1]], sky.side, { mode: TILES, uv });
        if (i % 6 === 0 && r - l > 30) {
          box(l + 20, -160, 0, 26, 280, 30, sky.side, { to: mix(sky.side, 0, 0.3) });
          box(l + 20, -26, 0, 38, 12, 46, sky.side);
        }
        // The end of a sprint, chequered.
        if (line)
          for (let c = 0; c < 12; c++)
            for (const d of [0, 1])
              face([[l + d * 8, 0.9, LANE - c * 5], [l + d * 8 + 8, 0.9, LANE - c * 5], [l + d * 8 + 8, 0.9, LANE - 5 - c * 5], [l + d * 8, 0.9, LANE - 5 - c * 5]], (c + d) % 2 ? INK : WHITE, { glow: true });
      }
      for (const [x, d] of [[a, -1], [b, 1]] as const)
        if (x > from && x < to) face([[x, -20, LANE], [x, 0, LANE], [x, 0, -LANE], [x, -20, -LANE]], mix(sky.side, RED, 0.5), {}, [x - d * 9, -9, 0]);
    };
    let x = from;
    for (const { x: a, w } of holes) {
      stretch(x, a);
      x = a + w;
      face([[a, -2, -LANE], [x, -2, -LANE], [x, -110, -LANE], [a, -110, -LANE]], 0xc82a18, { glow: true, a: 0.75, fade: true });
      for (const [i, [text, color]] of ([["<<< you", 0x5fe0a8], ["=====", 0xc9ced6], [">>> main", 0xff7a66]] as const).entries()) label(text, a + w / 2, -14 - i * 14, 0, color, { size: 12 });
    }
    stretch(x, to);
  };

  /** A line of light behind the player, wider for the AI's. */
  const ribbon = ({ trail, cam }: View) => {
    for (let i = 1; i < trail.length; i++) {
      const [a, b] = [trail[i - 1]!, trail[i]!];
      if (a[2] !== b[2]) continue;
      const k = Math.max(0, Math.min(1, (b[0] - cam) / 125)),
        r = (b[2] ? 6 : 1.8) * k;
      face([[a[0], -a[1] - r, -2], [b[0], -b[1] - r, -2], [b[0], -b[1] + r, -2], [a[0], -a[1] + r, -2]], b[2] ? 0x3f8cff : GREEN, { glow: true, a: Math.max(0.05, k * 0.8) });
    }
  };

  return {
    forget: g.forget,
    draw(v: View) {
      const { s, course, W, H, under, cam, calm, bot } = v,
        sky = v.dark ? NIGHT : DAY,
        end = cam + W + 40;
      g.begin(W, H, under, cam);
      models.at(calm ? 0 : s.n);
      const items = course.items.filter((i) => i.x + i.w + 40 > cam && i.x - MOVED < end);
      city(v, sky);
      walkway(v, sky, items);
      // Where a PR is taken, the world shows the code it is made of.
      for (const { x, y, text, kind, left } of v.lit) {
        const color = left > 0.86 ? WHITE : kind === "it" ? 0x8fc4ff : kind === "bad" ? 0xff8a70 : 0x7dffbe;
        [...text].forEach((c, j) => {
          if (c === " ") return;
          pane(x + j * 8, y - 16, 8, 16, -LANE - 2, 0x0a0e2c, { a: Math.min(0.62, left) });
          label(c, ...over(x + j * 8 + 4, y - 8, -LANE - 1), color, { size: 12, edge: false, mono: true, a: Math.min(1, left * 1.7) });
        });
      }

      const shadow = (x: number, y: number, r: number) => {
        const k = Math.max(0.35, 1 - y / 220);
        if (items.some((i) => i.kind === "conflict" && x > i.x && x < i.x + i.w)) return;
        within(x, 0.5, 0, () => face(star(r * k, 4, 0.97).map(([a, b]): P => [a, 0, b * 0.6]), 0, { glow: true, a: 0.4 }));
      };
      for (const it of items) {
        const { x, w, kind } = it;
        if (kind === "bug" || kind === "standup") {
          shadow(bugX(it.bug!, s.n) + 8, 0, 13);
          models.bug(it.bug!, s.n);
        }
        if (kind === "standup") models.sign(x, w, 92, "Stand-up", 0xf0a070);
        else if (kind === "meeting") {
          const p = it.twist ? settled(it, s.x) : 1,
            q = 1 - p;
          if (it.twist)
            for (let i = 0; i < w; i += 10)
              face([[x + i, 0.4, LANE], [x + i + 5, 0.4, LANE], [x + i + 5, 0.4, -LANE], [x + i, 0.4, -LANE]], 0xffb21e, { glow: true });
          models.sign(
            x + (it.twist === "move" ? MOVED * q : 0),
            it.twist === "extend" ? 80 + (w - 80) * p : w,
            50 + (it.twist === "add" ? 400 * q * q : 0),
            "Meeting",
            0xf0cb6a,
          );
        } else if (kind === "legacy" || kind === "prod" || kind === "debt") within(x, 0, 0, models.obstacle[kind]);
      }

      course.prs.forEach((p: Pr, i) => {
        if (p.x + p.w + 60 < cam || p.x > end) return;
        const [x, y] = [p.x + p.w / 2, p.y + p.h / 2],
          taken = v.taken.get(i);
        if (!taken) {
          const bad = turned(p, s);
          return within(x, y + (calm ? 0 : models.bob(i)), 0, () => (p.perk ? models.perk[p.perk]() : models.chip(bad ? 1 : p.n, bad)));
        }
        if (taken.said) label(taken.said, x, y + 32, 20, taken.bad ? 0xff9a88 : WHITE, { size: 14 });
        const age = (s.n - taken.n) / 60;
        if (calm || age > 1) return;
        const color = taken.bad ? RED : taken.ai ? 0x4b9bff : p.perk ? GOLD : 0x3fd896;
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2 + i,
            far = (20 + some(k + i) * 45) * (1 - (1 - age) ** 3);
          within(x + Math.cos(a) * far, y + Math.sin(a) * far - age * age * 30, some(k) * 30, () => lathe([[0.2, -4], [2.6, 0], [0.2, 4]], color, 4, { glow: true }), { roll: a + age * 6, k: 1.3 * (1 - age) + 0.1 });
        }
      });

      for (let k = Math.max(1, Math.floor(cam / SPRINT)); k * SPRINT < end; k++) {
        const x = k * SPRINT;
        for (let y = 4; y < H; y += 14) pane(x, y, 2, 8, -LANE, sky.sun);
        stick([x, 0, -LANE], [x, 150, -LANE], 2, STEEL);
        box(x + 38, 138, -LANE, 74, 22, 3, 0x5a6478);
        label(`Sprint ${k + 1}`, x + 38, 138, -LANE + 3, WHITE, { size: 14 });
      }

      ribbon(v);
      if (v.crew) {
        const { kind, x, y, text } = v.crew;
        shadow(x, 40, 22);
        within(x, y, -4, models.crew[kind], { turn: 0.45 });
        label(text, ...over(x - 40, Math.min(y + 74, H - under - 14), 24), INK, { back: 0xffffff });
      }

      const lying = s.dead && !["replaced", "quota", "conflict"].includes(s.dead),
        lean = lying ? 1.3 : s.ground ? 0 : -Math.max(-12, Math.min(16, -s.vy / 28)) * (Math.PI / 180);
      shadow(s.x, s.y, 13);
      within(s.x, s.y, 0, () => models.hero(v), { roll: lean, turn: 0.45 });
      shadow(bot.x, 20, 17 * bot.k);
      within(bot.x, bot.y, -2, () => models.robot(v), { turn: -0.42, k: bot.k });
      // Smoke of the jet, left where it burned.
      if (!calm)
        v.trail.forEach(([x, y, ai], i) => {
          if (!ai || i % 3) return;
          const age = (s.x - x) / 110;
          within(x - 10, -y - 8 - some(i) * 6, -4, () => lathe([[0.4, -3], [3, 0], [0.4, 3]], 0x8fc0ff, 5, { glow: true, a: 0.35 }), { k: 0.6 + age * 1.6 });
        });
      for (const c of v.coins) within(c.x, c.y, 18, models.coin, { k: c.k * 0.42, turn: c.a });

      // The gauge: tokens, and the coffee left above them.
      const low = s.tokens < COST;
      pane(s.x - 17, s.y + 55, 34, 9, 25, INK);
      pane(s.x - 15, s.y + 57, 30, 5, 25.2, 0x465064);
      pane(s.x - 15, s.y + 57, s.tokens * 0.3, 5, 25.4, low ? 0xff5a40 : 0x4b9bff, { to: low ? RED : BLUE, mode: FLAT });
      if (s.slow) pane(s.x - 15, s.y + 65, (s.slow / COFFEE) * 30, 3, 25.4, 0xd9a066);
      if (s.guard) {
        const [x, y] = [s.x + 24, s.y + 59];
        stick([x - 4, y, 25], [x - 1, y - 4, 25], 1.4, 0x3fd896, 1.4, { glow: true });
        stick([x - 1, y - 4, 25], [x + 5, y + 5, 25], 1.4, 0x3fd896, 1.4, { glow: true });
      }

      // Pages all over what lies ahead.
      const wall = s.x + speed(s.x) * SIGHT;
      if (s.fog && wall < end) {
        const [w, h] = [cam + W - wall, H];
        pane(wall, -under, w, h, 40, PAPER, { mode: PAGES, uv: [[wall, 0], [wall, h], [wall + w, h], [wall + w, 0]] });
      }
      if (bot.near) face([[cam - 9, -under * 1.2, 41], [cam - 9, H, 41], [cam + 190, H, 41], [cam + 190, -under * 1.2, 41]], RED, { glow: true, a: Math.min(0.75, bot.near * 0.75), fade: true });
      g.end({ haze: sky.haze, lamp: sky.lamp, lit: sky.lit, snap: !calm });
    },
  };
}
