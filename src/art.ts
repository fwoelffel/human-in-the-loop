/**
 * The sprites, drawn with curves in the units of the rules, up being negative, then cut into pixels by
 * kit.ts, inked and in flat tones, as on a cel. People have big heads on small bodies, and dress like grown-ups.
 * Green is the hand and blue the AI.
 */
import { some } from "./pixels.ts";
import type { Hand, P, makeKit } from "./kit.ts";

type Bake = ReturnType<typeof makeKit>;
const GREEN = 0x3cf0a0,
  BLUE = 0x4cb4ff,
  PINK = 0xff4ca8,
  AMBER = 0xffb648,
  RED = 0xff4a48,
  SKIN = 0xf2b496,
  HAIR = 0x4a3478,
  JACKET = 0x16a87e,
  CLOTH = 0x3a44a0,
  STEEL = 0x565c8c,
  NIGHT = 0x1a1638;
const TURN = Math.PI * 2;
const bent = (from: P, a: number, one: number, b: number, two: number): [P, P, P] => {
  const mid: P = [from[0] + Math.sin(a) * one, from[1] + Math.cos(a) * one];
  return [from, mid, [mid[0] + Math.sin(b) * two, mid[1] + Math.cos(b) * two]];
};
const poly = (points: P[]) => `M${points.map((p) => p.join(" ")).join("L")}Z`;

/** A posture: each leg then each arm as two angles from straight down, forwards being positive; the near one comes first. */
interface Body {
  legs: [P, P];
  arms: [P, P];
  /** How far the hips are off the ground. */ hip: number;
  lean: number;
  nod: number;
  /** What the hair and the jacket do in the wind, from -1 to 1. */ wind: number;
  /** Stretched above 0, squashed below. */ give: number;
}
const [THIGH, SHIN] = [5.8, 5.8];
const mid = (a: number, b: number, t: number) => a + (b - a) * t,
  both = (a: [P, P], b: [P, P], t: number) => a.map((p, i) => p.map((v, j) => mid(v, b[i]![j]!, t))) as [P, P];
const between = (a: Body, b: Body, t: number): Body => ({
  legs: both(a.legs, b.legs, t),
  arms: both(a.arms, b.arms, t),
  hip: mid(a.hip, b.hip, t),
  lean: mid(a.lean, b.lean, t),
  nod: mid(a.nod, b.nod, t),
  wind: mid(a.wind, b.wind, t),
  give: mid(a.give, b.give, t),
});
/** How a foot turns with its shin: the toes point down once it lifts. */
const tilt = ([a, b]: P) => -Math.max(-0.95, Math.min(0.4, (a - b) * 0.8));
/** Hips as high as the lowest foot puts them, toe or heel. */
const stood = (legs: [P, P]) => Math.max(...legs.map(([a, b]) => Math.cos(a) * THIGH + Math.cos(a - b) * SHIN + Math.max(...[-3.5, 7.5].map((x) => x * Math.sin(tilt([a, b])) + 2.6 * Math.cos(tilt([a, b])))))) - 0.2;
const still = (legs: [P, P], more: Partial<Body>): Body => ({ legs, arms: [[0.3, 1.5], [0.5, 1.55]], hip: stood(legs), lean: 0.03, nod: 0, wind: 0, give: 0, ...more });

/** A place in the stride, from 0 to 1. */
const running = (at: number): Body => {
  const p = at * TURN,
    leg = (late: number): P => [0.2 + 0.98 * Math.sin(p + late), 0.2 + 1.5 * Math.max(0, Math.cos(p + late + 0.25)) ** 1.3],
    legs: [P, P] = [leg(0), leg(Math.PI)],
    sway = Math.sin(p * 2) * 0.1;
  return still(legs, { hip: stood(legs) + Math.max(0, Math.sin(p * 2 + 0.6)) * 1.3, arms: [[0.3 - sway, 1.48], [0.55 + sway, 1.55]], lean: 0.17, nod: 0.02 + Math.sin(p * 2) * 0.035, wind: Math.sin(p * 2 + 1), give: Math.sin(p * 2 + 0.6) * 0.025 });
};
/** A jump by hand, from the push at 0 to the feet reaching for the ground at 1. */
const hopping = (at: number): Body => {
  const push: Body = { legs: [[-0.75, 0.15], [1.25, 1.5]], arms: [[-1, -0.4], [2.1, 2.6]], hip: 13, lean: 0.2, nod: -0.12, wind: -1, give: 0.08 },
    tuck: Body = { legs: [[1.3, 2], [0.5, 1.9]], arms: [[-1.2, -0.5], [1.9, 2.4]], hip: 14, lean: 0.14, nod: 0, wind: 0.1, give: 0 },
    reach: Body = { legs: [[0.75, 0.35], [-0.25, 0.5]], arms: [[-1.7, -2.1], [2, 2.3]], hip: 13.5, lean: 0.08, nod: 0.12, wind: 1, give: 0.05 };
  return at < 0.5 ? between(push, tuck, at * 2) : between(tuck, reach, at * 2 - 1);
};
/** At the hands of the AI: `rise` goes from 1, under power, to 0, carried. */
const flying = (rise: number, beat: number): Body => {
  const flap = Math.sin(beat * TURN);
  return between(
    { legs: [[-0.45, 0.8 + flap * 0.12], [0.35, 1.5]], arms: [[1.2, 1.5], [-0.9, -0.6]], hip: 14, lean: 0.4, nod: -0.1, wind: 0.5 + flap * 0.4, give: 0 },
    { legs: [[-0.75, 0.2 + flap * 0.12], [-0.4, 0.65 - flap * 0.12]], arms: [[1.45, 1.65], [-0.7, -0.5]], hip: 14, lean: 0.62, nod: -0.32, wind: flap * 0.7 - 0.3, give: 0.05 },
    rise,
  );
};
const landing = still([[1, 1.7], [-0.15, 1]], { arms: [[-1.1, -0.5], [1.3, 1.7]], lean: 0.3, nod: 0.12, wind: 0.6, give: -0.13 });

export interface Posture {
  body: Body;
  /** The AI has the controls. */ ai: boolean;
  /** How long its flame is, or 0. */ burn: number;
  laptop: boolean;
}
export const STRIDE = 24; // pictures in a stride
/** Every posture there is, by name. The last number says how far it has melted from the one before, in quarters. */
export const postures = new Map<string, Posture>();
{
  const add = (name: string, body: Body, o: Partial<Posture> = {}) => postures.set(name, { body, ai: false, burn: 0, laptop: false, ...o });
  add("idle", still([[-0.12, 0.03], [0.2, 0.14]], {}), { laptop: true });
  for (let i = 0; i < STRIDE; i++) add(`run ${i} 4`, running(i / STRIDE), { laptop: true });
  for (let i = 0; i < STRIDE; i += 2) for (let t = 0; t < 4; t++) add(`run ${i} ${t}`, between(landing, running(i / STRIDE), t / 4), { laptop: true });
  for (let i = 0; i <= 12; i++) add(`hop ${i}`, hopping(i / 12));
  for (let rise = 0; rise <= 4; rise++)
    for (const up of [false, true]) {
      const fly = (beat: number, t: number) =>
        add(`fly ${rise} ${beat} ${up} ${t}`, between(hopping(0.3), flying(rise / 4, beat / 8), t / 4), { ai: true, burn: up ? 0.75 + Math.sin((beat / 8) * TURN) * 0.25 : 0 });
      for (let beat = 0; beat < 8; beat++) fly(beat, 4);
      for (let t = 0; t < 4; t++) fly(0, t);
    }
  add("fall", hopping(0.5));
  add("gone", still([[-0.1, 0.05], [0.25, 0.3]], { arms: [[-0.7, -0.4], [0.5, 0.8]], lean: 0.05, nod: 0.18 }));
}

export type Eyes = "open" | "shut" | "wide" | "out";
/** A big head on a small body, seen from three quarters: skin and eyes. The origin is the chin. */
const face = (h: Hand, skin: number, iris: number, eyes: Eyes) => {
  h.part("M-7.500 -9Q-8 -17.500 1 -17.800Q9.800 -17.500 9.900 -9.500Q9.900 -4.500 6.500 -1.500Q4 .5 1.500 .2Q-5.500 -.5 -7.500 -9Z", skin, { thick: 1.3, deep: 0.3 });
  for (const [x, wide] of [[0.4, 3.9], [6.300, 3]] as const) {
    if (eyes === "shut" || eyes === "out") {
      h.line(eyes === "shut" ? `M${x} -6.300Q${x + wide / 2} -5 ${x + wide} -6.300` : `M${x} -8.500L${x + wide} -5M${x + wide} -8.500L${x} -5`, 0x2a1634, 0.9);
      continue;
    }
    const top = eyes === "wide" ? -10.600 : -9.600;
    h.flat(`M${x} ${top}H${x + wide}V-4.500Q${x + wide / 2} -3.400 ${x} -4.500Z`, 0xfff8fc);
    if (eyes === "wide") h.flat(`M${x + 1} -8.200h${wide - 1.8}v2.300h${1.8 - wide}Z`, 0x2a1634);
    else {
      h.flat(`M${x + 0.700} ${top}H${x + wide}V-4.300Q${x + wide / 2 + 0.5} -3.600 ${x + 0.700} -4.300Z`, 0x2a1634);
      h.flat(`M${x + 0.900} -6.900H${x + wide - 0.200}V-4.700H${x + 0.900}Z`, iris);
      h.dot(x + 1.4, -8.4, 0xffffff, 1, 2);
    }
    h.line(`M${x - 0.400} ${top + 0.200}L${x + wide + 0.200} ${top - (eyes === "wide" ? 0 : -0.300)}`, 0x2a1634, 1.100);
  }
  if (eyes === "wide" || eyes === "out") h.flat("M4 -2.800a1.300 1.100 0 1 0 2.600 0a1.300 1.100 0 1 0 -2.600 0Z", 0x6a2038);
  else h.line("M4 -2.200Q5.800 -1.800 7 -2.900", 0x8a3c48, 0.8);
};

/** The player: two and a half heads tall, in a coat too big, with everything on that lights up. */
export const hero = (bake: Bake, { body, ai, burn, laptop }: Posture, scared: boolean, eyes: Eyes) =>
  bake([-24, -52, 22, 14], (h) => {
    const glow = ai ? BLUE : GREEN,
      { lean, wind } = body,
      hip: P = [-0.5, -body.hip],
      chest: P = [hip[0] + Math.sin(lean) * 9, hip[1] - Math.cos(lean) * 9];
    const leg = ([a, b]: P, far: boolean) => {
      const [top, knee, foot] = bent([hip[0] + (far ? 1.700 : -1.200), hip[1]], a, THIGH, a - b, SHIN);
      h.limb([top, knee, [foot[0], foot[1] - 0.8]], [3.3, 3, 2.7], far ? 0x262a56 : CLOTH);
      h.at(foot[0], foot[1], () => {
        h.part("M-3.200 -3Q0 -4.200 2.200 -3.200Q3.400 -1.400 6 -1.200Q7.800 -.6 7.400 2.200H-3.400Q-4.200 -.6 -3.200 -3Z", far ? 0x9c96c4 : 0xf4f0fc, { thick: 1 });
        h.flat("M-3.500 1.200H7.500V2.600H-3.500Z", glow);
      }, tilt([a, b]));
    };
    const torso = (inside: () => void) => h.at(hip[0], hip[1], inside, lean);
    const arm = ([a, b]: P, far: boolean) => {
      const [top, elbow, hand] = bent([chest[0] + (far ? 2.600 : -2.200), chest[1] + 2.200], a, 4.8, b, 4.8);
      h.limb([top, elbow, hand], [2.7, 2.7, 2.5], far ? 0x1c5450 : JACKET);
      h.part(`M${hand[0] - 2} ${hand[1]}a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z`, ai ? 0x2c2850 : SKIN, { thick: 0.7 });
      return hand;
    };
    h.at(0, 0, () => {
      arm(body.arms[1], true);
      leg(body.legs[1], true);
      // The tail of the coat, in the wind.
      torso(() => h.part(`M-4 -5Q-8.500 ${-3 - wind} ${-11 + wind * 0.6} ${1 - wind * 1.8}Q-8 ${4 - wind} -1 3Z`, 0x1c5450, { thick: 0.9 }));
      leg(body.legs[0], false);
      if (ai)
        torso(() => h.at(-7, -3, () => {
          if (burn) {
            h.flat(`M-2.600 0Q-4.500 6 0 ${9 + burn * 8}Q4.500 6 2.600 0Z`, 0x2f6cf0);
            h.flat(`M-1.600 0Q-2.400 4 0 ${5 + burn * 5}Q2.400 4 1.600 0Z`, 0xb8f0ff);
          }
          h.light(0, 5, burn ? 17 : 9, 0x3a7cff);
        }, -0.2));
      torso(() => {
        h.part("M-9.500 -9.500Q-10.200 -2 -8 -1L-3 -1V-10Z", STEEL, { thick: 1 });
        h.line("M-8.200 -7.500V-3.500", glow, 1.200);
        h.part("M-5 -9.500Q0 -11 5 -9.200Q6.600 -4 6 2Q0 3.800 -5.800 2.200Q-6.600 -4 -5 -9.500Z", JACKET);
        h.part("M2.400 -9.600L5 -9Q6.400 -4 5.800 1.600L3 2.200Q4 -4 2.400 -9.600Z", 0x2a2648, { thick: 0.6 });
        h.line("M2.200 -9.500Q3.900 -4 2.800 2.200", glow, 0.9);
      });

      h.at(chest[0] + Math.sin(lean) * 1.5 - 0.5, chest[1] + 0.8, () => {
        // Hair behind, in locks that the wind lifts.
        const w = wind * 1.3;
        h.part(`M8 -19Q0 -25 -7 -20.500Q-11 -20 ${-14.500 + w * 0.4} ${-20.500 + w}Q-12 -17.500 -11.500 -16Q-14 -15 ${-16 + w * 0.3} ${-13.500 + w * 1.200}Q-13 -12 -11 -11.500Q-12.500 -9 ${-13.500 - w * 0.2} ${-6 + w}Q-9 -6 -6 -2.500L4 -6Z`, HAIR);
        face(h, SKIN, glow, eyes);
        // The fringe, and the light that runs round it.
        h.part(`M-8 -5.500Q-11.500 -15 -6.500 -20Q0 -24.500 7 -20.800Q12.500 -17.500 ${10.800 + w * 0.2} -9.800Q9.800 -11.500 9.200 -13.800Q8.400 -11.200 6.800 -10.400Q6.400 -12.600 5 -14.200Q4 -11 .8 -9.600Q.8 -12 -.4 -13.800Q-1.600 -9.800 -4.200 -8.500L-4.800 -4.500Q-6.500 -4.500 -8 -5.500Z`, HAIR, { thick: 1.4 });
        h.line("M-6.500 -16.500Q-4.500 -19 -1.500 -19.600M1.500 -19.800Q5.500 -19.500 7.500 -17", 0xa088e0, 1.300);
        if (!ai && eyes !== "out") h.line(scared ? "M.4 -11.800L4 -13M6.600 -13L9 -11.800" : "M.4 -11.700L4.200 -11M6.500 -11L9 -11.700", 0x2a1634, 0.9);
        if (ai) {
          // The visor comes down.
          h.part("M-4 -10.500H10.300Q11.200 -7.500 10 -5H-3.500Z", 0x1a3c8c, { thick: 0.6 });
          h.flat("M-2.500 -9.200H9.600V-7.600H-2.500Z", 0x8ee0ff);
          h.light(6, -7.5, 9, 0x2f7cf0);
        }
        // Headphones: over the hair, a ring alight.
        h.line("M-5 -10Q-6 -21.500 1 -23.600", 0x2a1634, 3);
        h.line("M-5 -10Q-6 -21.500 1 -23.600", STEEL, 1.500);
        h.part("M-8.800 -8a3.800 4.200 0 1 0 7.600 0a3.800 4.200 0 1 0 -7.600 0Z", 0x565c8c, { thick: 1 });
        h.flat("M-7 -8a2 2.300 0 1 0 4 0a2 2.300 0 1 0 -4 0Z", glow);
        h.flat("M-5.900 -8a.9 1.100 0 1 0 1.800 0a.9 1.100 0 1 0 -1.800 0Z", 0x1a1638);
        h.light(-5, -8, 7, glow);
        if (scared) h.part("M-11 -17Q-13.500 -13.500 -11 -12.500Q-8.800 -13.500 -11 -17Z", 0xb8f0ff, { thick: 0.5 });
      }, body.nod);

      const [x, y] = arm(body.arms[0], false);
      if (laptop)
        h.at(x + 0.5, y + 1.200, () => {
          h.part("M-3 0L6.500 -.6L7.200 .8L-2.500 1.500Z", 0xb0b4dc, { thick: 0.5 });
          h.part("M6.200 -.4L8.800 -7.800L10.200 -7.400L7.800 .8Z", 0x8a90c4, { thick: 0.5 });
          h.line("M6 -1.200L8.300 -7.300", GREEN, 0.9);
          h.light(5, -5, 11, 0x20b070);
        });
    }, 0, 1 - body.give * 0.6, 1 + body.give);
  });

/** The AI: a sleek machine with a screen for a face, and the tie of the job it wants. `m` goes from 0, far and polite, to 1; `beat` too, over and over. */
export const robot = (bake: Bake, m: number, fed: boolean, beat = 0) => {
  const near = Math.max(0, m - 0.45) / 0.55,
    wave = (late: number) => Math.sin(beat * TURN + late),
    mixed = (a: number, b: number, t: number) => [16, 8, 0].reduce((c, s) => c | (Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s), 0),
    glow = m < 0.55 ? mixed(BLUE, 0xc070ff, m / 0.55) : mixed(0xc070ff, 0xff4070, (m - 0.55) / 0.45),
    shell = mixed(0xd4d8f0, 0xb89ac8, m),
    dark = mixed(0x2c3468, 0x43204e, m);
  return bake([-28, -48, 24 + near * 26, 16], (h) => {
    // A ring of light behind it, and what keeps it in the air.
    h.line("M-15 -21A16 16 0 1 1 15 -21", glow, 1.1);
    h.light(0, -20, 30, mixed(0x2050b0, 0x90204c, m));
    for (const [x, long] of [[-7, 8], [0, 12], [7, 8]] as const) {
      h.flat(`M${x - 2.200} 0Q${x} ${long * (1.7 + wave(x) * 0.35)} ${x + 2.200} 0Z`, glow);
      h.flat(`M${x - 1} 0Q${x} ${long * (1 + wave(x) * 0.25)} ${x + 1} 0Z`, 0xffffff);
    }
    // Arms: folded, then reaching.
    const arm = (y: number, far: boolean) => {
      const x = 15 + near * 28,
        hand: P = near ? [x + wave(y) * 1.6, y + 2 - near * 4 + wave(y + 1) * 1.4] : [far ? 11 : 8, y + 9 + wave(y) * 0.8],
        elbow: P = near ? [(12 + x) / 2, y + 6 - near * 3] : [15, y + 7];
      h.limb([[12, y], elbow, hand], [2.6, 2.1, 1.7], far ? dark : 0x6a72a8);
      h.flat(`M${elbow[0] - 1.400} ${elbow[1]}a1.400 1.400 0 1 0 2.800 0a1.400 1.400 0 1 0 -2.800 0Z`, glow);
      for (const [i, a] of [-0.55, 0, 0.5].entries()) h.limb([hand, [hand[0] + 3.600, hand[1] + a * 4], [hand[0] + 6.600 - i * 0.500, hand[1] + a * 5 + near * 1.2]], [1.5, 1.2, 0.7], shell);
    };
    arm(-18, true);
    // The body: a dark core between two pale plates.
    h.part("M-12 -13Q-13 -2 -5 1H5Q13 -2 12 -13Z", dark);
    h.part("M-13.500 -15Q-14 -5 -8 -1.500Q-7 -8 -8.500 -15Z", shell);
    h.part("M13.500 -15Q14 -5 8 -1.500Q7 -8 8.500 -15Z", shell);
    h.flat("M-5 -.5H5L3.500 .8H-3.500Z", glow);
    // The head: a screen, curved like a visor.
    h.part("M-16 -32Q-16 -39 -9 -39.500H9Q16 -39 16 -32V-21Q16 -14 9 -13.500H-9Q-16 -14 -16 -21Z", shell, { thick: 2 });
    h.part("M-13 -31Q-13 -36 -8 -36.200H10Q14.500 -36 14.500 -31V-22Q14.500 -17 10 -16.800H-8Q-13 -17 -13 -22Z", 0x14122e, { thick: 0.6 });
    h.flat("M-9 -35H0L-6 -28.500H-11.800Q-12.300 -34 -9 -35Z", 0x3c3e7c);
    h.flat("M2 -35H4.500L-1.500 -28.500H-4Z", 0x3c3e7c);
    h.line("M-12 -37.600Q-10.500 -38.300 -4 -38.300", 0xffffff, 1.200);
    h.limb([[-9, -39.500], [-11, -43.500]], [0.900, 0.700], dark);
    h.dot(-11, -44.500, glow, 2, 2);
    h.light(-11, -44, 7, glow);
    // Two thin bars of light, level then frowning, and a voice that rises.
    const slant = Math.max(0, m - 0.3) * 3.4,
      low = fed ? -24 : -26;
    for (const d of [-1, 1]) h.flat(poly([[1.500 + d * 9.500, -29.500], [1.500 + d * 3, -29.500 + slant], [1.500 + d * 3, low + slant * 0.4], [1.500 + d * 9.500, low]]), fed ? 0xffffff : glow);
    for (const [i, much] of [0.5, 0.9, 0.6, 1, 0.7, 0.4].entries()) {
      const tall = 0.500 + much * (fed ? 2.200 : 0.4 + m * 1.6) * (0.65 + wave(i * 2.3) * 0.35);
      h.line(`M${i * 2 - 3.500} ${-20.800 - tall}V${-20.800 + tall}`, glow, 0.9);
    }
    h.light(1.5, -26, 13, glow);
    // The tie says who hired it.
    h.part("M-1.600 -13.200H1.900L1.100 -10.800H-.8Z", 0xe8405c, { thick: 0.4 });
    h.part("M-.8 -10.800H1.100L2.700 -2.500L.2 .3L-2.300 -2.500Z", 0xe8405c, { thick: 0.6 });
    arm(-9, false);
  });
};

/** A bug: lacquer, six legs, and eyes that glow. It is drawn facing left, in the 16 by 20 units of the rules. */
export const bug = (bake: Bake, step: number) =>
  bake([-13, -23, 13, 1], (h) => {
    const p = (step / 12) * TURN;
    for (const i of [0, 1, 2]) {
      const x = i * 4.500 - 3.500,
        lift = Math.max(0, Math.sin(p + i * 2.1)) * 2.2,
        way = Math.cos(p + i * 2.1) * 1.6;
      h.limb([[x, -5], [x - 2.500 + way * 0.5, -7 - lift], [x - 3.500 + way, -0.700 - lift]], [1.1, 0.9, 0.6], 0x7a2444);
    }
    h.part("M-7 -4Q-8 -14 0 -15.500Q9.500 -16 10 -6Q8 -2.500 0 -2.500Q-6 -2.500 -7 -4Z", 0xd0304c, { thick: 1.8 });
    h.line("M1 -15Q4.500 -9 9.800 -6.500M1.500 -3Q4 -9 1 -15", 0x5a1034, 0.9);
    h.line("M3 -13.800Q6 -13.300 7.500 -10.500", 0xffd0d0, 1.100);
    for (const [x, y] of [[-3, -10], [-1.500, -6.500], [5, -12], [6.500, -5]] as const) h.flat(`M${x - 1} ${y}a1 1 0 1 0 2 0a1 1 0 1 0 -2 0Z`, AMBER);
    h.part("M-5 -3.500Q-11 -3 -10.500 -7.500Q-9.500 -11.500 -5.500 -10.500Z", 0x4a1a48, { thick: 0.9 });
    h.line(`M-9 -10Q-10 -16 ${-6.500 + Math.sin(p) * 0.6} -18.500M-7 -10.500Q-6 -15 ${-2.500 + Math.sin(p) * 0.6} -17.500`, 0x7a2444, 0.8);
    h.flat("M-10 -7.500a1.400 1.400 0 1 0 2.800 0a1.400 1.400 0 1 0 -2.800 0Z", 0xffe070);
    h.light(-8.6, -7.5, 7, 0xff7030);
    h.light(2, -8, 13, 0x801830);
  });

/** What a bug turns into in a breach: a centipede, 46 by 14 at its six rings. It faces left, and grows ring by ring. */
export const centipede = (bake: Bake, step: number, rings = 6) =>
  bake([-27, -19, 27, 1], (h) => {
    const p = (step / 12) * TURN,
      from = 5 - rings * 3.300, // around its middle, whatever its length
      ring = (i: number): P => [from + i * 6.600, -7.500 + Math.sin(p - i * 1.1) * 0.8];
    for (let i = rings - 1; i >= 0; i--) {
      const [x, y] = ring(i),
        way = Math.cos(p - i * 1.3) * 2,
        lift = Math.max(0, Math.sin(p - i * 1.3)) * 1.6;
      for (const side of [-1.8, 1.8]) h.limb([[x + side * 0.6, y + 2], [x + side * 1.7 + way * 0.4, y + 3.400 - lift], [x + side * 1.5 + way, -0.600 - lift]], [0.9, 0.8, 0.5], 0xe07038);
      // Each ring keeps a bit of the ladybird's shell, and a spike.
      h.part(`M${x - 4.300} ${y + 2.500}Q${x - 4.800} ${y - 4} ${x - 0.500} ${y - 4.500}L${x + 3} ${y - 7}L${x + 3.200} ${y - 3.500}Q${x + 5} ${y - 1} ${x + 4} ${y + 2.500}Q${x} ${y + 4.500} ${x - 4.300} ${y + 2.500}Z`, i & 1 ? 0xc02848 : 0xf04450, { thick: 1.2 });
      h.flat(`M${x - 1.500} ${y - 1.200}a1.100 1.100 0 1 0 2.200 0a1.100 1.100 0 1 0 -2.200 0Z`, AMBER);
    }
    const [x, y] = [from - 6, -7 + Math.sin(p + 1.1) * 0.6],
      gape = Math.sin(p * 2) * 0.8;
    h.line(`M${x} ${y - 4}Q${x - 2} ${y - 9} ${x - 6} ${y - 8 + gape}M${x + 2} ${y - 4}Q${x + 2} ${y - 10} ${x - 2} ${y - 10.500 + gape}`, 0xe07038, 0.9);
    h.part(`M${x + 4} ${y + 3}Q${x - 2} ${y + 5.500} ${x - 5} ${y + 1.500}Q${x - 6} ${y - 4} ${x - 0.500} ${y - 5}Q${x + 5} ${y - 5} ${x + 4} ${y + 3}Z`, 0x4a1a48, { thick: 1.1 });
    h.part(`M${x - 4} ${y + 1}Q${x - 9} ${y + 1 - gape} ${x - 7} ${y + 6}Q${x - 5.500} ${y + 4} ${x - 1.500} ${y + 4}Z`, 0xf0dcc0, { thick: 0.6 });
    for (const [dx, dy, r] of [[-3.200, -1.500, 1.500], [0.200, -2.500, 1.100]] as const) {
      h.flat(`M${x + dx - r} ${y + dy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`, 0xfff0a0);
      h.light(x + dx, y + dy, r * 6, 0xff5020);
    }
    h.light(0, -7, 8 + rings * 4, 0xc86028);
  });

/** What a breach sends from the sky: a wasp gone wrong, 30 by 24 around its middle. It faces left. */
export const wasp = (bake: Bake, beat: number) =>
  bake([-18, -15, 18, 15], (h) => {
    const flap = Math.sin(beat * TURN);
    // Torn wings, the far one first.
    for (const [x, turn, c] of [[3, 0.45, 0x8878b8], [-1, 0, 0xc8d0f0]] as const)
      h.at(x, -3, () => h.part("M0 0Q-1 -8 5 -10.500L8 -9L9.500 -11L13 -8.500L12 -6.500L14 -4.500Q8 0 0 0Z", c, { thick: 0.8 }), turn - 0.25 + flap * 0.4, 0.95, 0.9 + flap * 0.15);
    // Legs that hang, and hook.
    for (const [x, d] of [[-6, 0], [-3, 1], [0, 2]] as const) h.line(`M${x} 2Q${x - 3} ${5 + flap * 0.4} ${x - 1} ${8 - d * 0.6}L${x - 3.500} ${10.500 - d * 0.7}`, 0x4a1a48, 1.3);
    // The belly, curled under, its rings and its sting.
    h.part("M8.500 8L5 12.500L6 6Z", 0xf0dcc0, { thick: 0.6 });
    h.part("M0 -3Q8 -7 13 -2Q16.500 4 10.500 9Q7 10.500 5.500 7.500Q8 4.500 4.500 3Q0 3 0 -3Z", 0xffa028, { thick: 1.4 });
    h.line("M5 -4.500Q7.500 -1 5.500 3M9.500 -4Q11 0 8 4.500M14 1Q11.500 3 8.500 7", 0x34123c, 2);
    // The chest, spiked, then the head: three eyes, and jaws.
    h.part("M-7 -4L-5.500 -8L-3 -5.500L-0.500 -8.500L1.500 -4Q4 1 0 3.500Q-6 5 -8 1Z", 0xb01c40, { thick: 1.3 });
    h.part("M-6 -5Q-12 -8.500 -14 -3Q-14.500 2.500 -9 3.500Q-4.500 2 -6 -5Z", 0x4a1a48, { thick: 1.1 });
    h.line(`M-10 -6Q-11 -11 -15 ${-11 + flap * 0.4}M-8 -6Q-8 -12 -11.500 ${-13 + flap * 0.4}`, 0x7a2444, 0.9);
    h.part("M-13 1Q-17 3 -14.500 7.500Q-13.500 4.500 -10 3.500Z", 0xf0dcc0, { thick: 0.6 });
    h.part("M-9 3Q-11 5 -8.500 8Q-8 5 -6.500 3Z", 0xf0dcc0, { thick: 0.6 });
    for (const [x, y, r] of [[-11.500, -2, 1.700], [-8, -3.200, 1.300], [-9, 0.500, 0.900]] as const) {
      h.flat(`M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`, 0xfff0a0);
      h.light(x, y, r * 6, 0xff5020);
    }
    h.light(3, 0, 20, 0xa03c18);
  });

const led = (h: Hand, x: number, y: number, c: number, r = 4) => {
  h.dot(x, y, c, 2, 1);
  h.light(x + 0.5, y, r, c);
};
/** A terminal nobody dares to switch off: 26 by 30. */
export const legacy = (bake: Bake, beat: number) =>
  bake([-2, -33, 28, 1], (h) => {
    h.part("M1 -7H25L26 0H0Z", 0xb8a48c);
    h.part("M1.500 -27Q1.500 -30 4.500 -30H21.500Q24.500 -30 24.500 -27V-10Q24.500 -7 21.500 -7H4.500Q1.500 -7 1.500 -10Z", 0xd2bc9c, { thick: 2 });
    h.part("M4 -25Q4 -27.500 6.500 -27.500H19.500Q22 -27.500 22 -25V-14Q22 -11.500 19.500 -11.500H6.500Q4 -11.500 4 -14Z", 0x2c1a24, { thick: 0.8 });
    for (const [y, x, w] of [[-24.500, 6.500, 8], [-22, 6.500, 12], [-19.500, 8.500, 6], [-17, 6.500, 4]] as const) h.flat(`M${x} ${y}h${w}v1.200h${-w}Z`, AMBER);
    if (beat) h.flat("M12 -17.500h2.500v2h-2.500Z", 0xffe8a0);
    h.flat("M3 -4.500H15V-3.300H3Z", 0x5a4650);
    h.flat("M16.500 -9.800H22V-8.600H16.500Z", 0x7a6468);
    led(h, 21, -3.5, RED);
    h.part("M15.500 -29L24 -27.500L23.300 -23.500L15 -25Z", 0xffe070, { thick: 0.5 });
    h.line("M17 -27L22 -26.100", 0x5a3a50, 0.6);
    h.light(13, -19, 17, 0xb06018);
  });
/** Crates of things to do later: 52 by 24. */
export const debt = (bake: Bake) =>
  bake([-2, -26, 54, 1], (h) => {
    const crate = (x: number, y: number, w: number, tall: number, c: number, band: number) => {
      h.part(`M${x} ${y - tall}h${w}v${tall}h${-w}Z`, c, { thick: 1.2 });
      h.line(`M${x + 2.200} ${y - tall + 2.200}h${w - 4.400}v${tall - 4.400}h${4.400 - w}Z`, 0x2c2444, 0.7);
      h.flat(`M${x + 1} ${y - 2.200}h${w - 2}v1.500h${2 - w}Z`, band);
      for (const dx of [1.2, w - 2]) for (const dy of [1.2, tall - 2]) h.dot(x + dx, y - tall + dy, 0xf0d8c0);
    };
    crate(0, 0, 27, 12, 0xa8664c, AMBER);
    crate(27, 0, 25, 12, 0x74608e, PINK);
    crate(3, -12, 24, 12, 0x826a98, PINK);
    crate(27, -12, 22, 11, 0xb87650, AMBER);
    h.part("M36 -23.500L40 -26L45 -23Z", 0xe8e0f0, { thick: 0.4 });
    h.light(26, -10, 24, 0x70284c);
  });
/** Production, on fire: 22 by 60, and flames above. */
export const prod = (bake: Bake, beat: number) =>
  bake([-6, -76, 28, 1], (h) => {
    const p = (beat / 12) * TURN;
    const flame = (x: number, w: number, tall: number, late: number, c: number) => {
      const t = tall * (1 + Math.sin(p + late) * 0.14),
        s = Math.sin(p + late + 1) * 1.6;
      h.flat(`M${x - w} -57Q${x - w - 1} ${-57 - t * 0.45} ${x + s} ${-57 - t}Q${x + w + 1} ${-57 - t * 0.4} ${x + w} -57Z`, c);
    };
    for (const [x, w, tall, late] of [[4, 4.500, 11, 0], [11, 6, 16.500, 2], [18, 4.500, 12, 4]] as const) flame(x, w, tall, late, 0xff5a30);
    for (const [x, w, tall, late] of [[5, 2.800, 7, 1], [11.500, 3.800, 11, 3], [17.500, 2.600, 7, 5]] as const) flame(x, w, tall, late, 0xffc04c);
    h.flat("M8 -57Q8 -62 11 -64Q14 -61 14 -57Z", 0xfff4c0);
    h.part("M0 -60H22V0H0Z", 0x4a4878, { thick: 1.8 });
    for (let i = 0; i < 4; i++) {
      const y = -56.500 + i * 13.600;
      h.part(`M2.500 ${y}h17v11.500h-17Z`, NIGHT, { thick: 0.5 });
      for (let n = 0; n < 3; n++) h.line(`M10.500 ${y + 3 + n * 2.700}h7`, 0x5c5690, 0.8);
      for (let n = 0; n < 2; n++) if (some(i * 5 + n * 3 + (beat >> 1)) > 0.35) led(h, 5, y + 3.500 + n * 4, RED, 5);
    }
    h.flat("M3 -60H19L15 -56H7Z", 0x201430);
    h.light(11, -64, 27, 0xe05a20);
    h.light(11, -28, 26, 0x801c34);
  });

/** Whoever ships without reading: a board that floats, a bomber jacket, a visor. The origin is under the board; `beat` goes from 0 to 1. */
export const vibe = (bake: Bake, beat: number) =>
  bake([-25, -58, 25, 14], (h) => {
    const wave = Math.sin(beat * TURN),
      late = Math.cos(beat * TURN);
    h.light(0, 6, 22, 0xb02c90);
    for (const x of [-10, 9]) {
      h.flat(`M${x - 3.500} 3Q${x} ${10 + wave * 2.5} ${x + 3.500} 3Z`, 0xff6cc8);
      h.flat(`M${x - 1.500} 3Q${x} ${7 + wave * 1.5} ${x + 1.500} 3Z`, 0xffe4f6);
    }
    h.part("M-19 -1Q-21 -4 -23 -5Q-20 2 -14 3H13Q20 2 23 -4Q19 -2 17 -1Z", 0x5c48a0, { thick: 1 });
    h.line("M-15 3.500H14", PINK, 1.300);
    // Knees that take the bumps.
    const y = -14 + wave * 0.8;
    h.limb([[2, y], [7, -8.500], [7.500, -3.500]], [3.300, 3, 2.600], 0x2c2a5c);
    h.limb([[-2, y], [-7, -8.500], [-7.500, -3.500]], [3.400, 3.100, 2.700], 0x3e3c80);
    for (const x of [-8.500, 7]) h.part(`M${x - 3} -5H${x + 2.500}Q${x + 3.500} -3 ${x + 6.500} -2.800V-.8H${x - 3.200}Z`, 0xffe070, { thick: 0.9 });
    h.at(0, y + 14, () => {
      h.limb([[3.500, -21.500], [9.500, -20], [14.500, -24]], [2.700, 2.600, 2.300], 0x5a3a98);
      h.part("M-5.500 -13Q-7.500 -18 -5 -23.500Q0 -25 5 -23.300Q7.500 -18 5.800 -13Q0 -11 -5.500 -13Z", 0x9a62f0);
      h.line("M1.500 -23.500Q3.300 -18 2.200 -12.500", 0xffd8f4, 0.9);
      h.part("M-6 -14.800Q0 -12.800 6 -14.600V-12Q0 -10 -6 -12.200Z", 0x4c3488, { thick: 0.6 });
      h.limb([[-4, -21], [-8.500, -17], [-5, -13.500]], [2.700, 2.600, 2.300], 0x8450dc);
      // A phone, held high: the prompt does the rest.
      h.part("M14 -34.500L20.500 -33L18 -23.500L11.800 -25Z", 0x282244, { thick: 0.6 });
      h.flat("M14.900 -33L19 -32L17.200 -25.200L13.200 -26.200Z", 0xffa4e0);
      h.light(16, -29, 12, PINK);
      h.at(-0.5, -21.800, () => {
        h.part(`M8 -19Q0 -25 -7 -20.500Q-11 -20 ${-13.500 + late * 0.4} ${-22 + wave * 0.8}Q-12 -17.500 -11 -15.500Q-12.500 -10 -8 -5L4 -6Z`, 0xb8b0e8);
        face(h, 0xc88468, PINK, "open");
        h.part(`M-8 -6Q-11.500 -15 -7.500 -20.500Q${-6 + late * 0.5} ${-27 + wave * 0.5} 1 -23.500Q5 ${-28 + late * 0.6} 8 -21.500Q13.500 -20.500 10.500 -12.500Q6 -15.500 .5 -13.500Q-3 -12 -4.500 -5Q-6.500 -4.500 -8 -6Z`, 0xf0ecff, { thick: 1.6 });
        h.part("M-4.500 -11.500H10.800Q11.500 -8 10.300 -5.200H-3.800Z", 0xc02480, { thick: 0.6 });
        h.flat("M-3 -10.200H10V-8.400H-3Z", 0xffc8ec);
        h.light(5, -8, 10, PINK);
      }, wave * 0.05);
    });
  });
/** Whoever adds meetings, in a flying armchair. The origin is under the seat; `beat` goes from 0 to 1. */
export const exec = (bake: Bake, beat: number) =>
  bake([-24, -54, 25, 26], (h) => {
    const wave = Math.sin(beat * TURN),
      late = Math.cos(beat * TURN);
    for (const x of [-9, 8]) {
      h.flat(`M${x - 3} 6Q${x} ${19 + (x > 0 ? wave : late) * 4} ${x + 3} 6Z`, 0xff8a3c);
      h.flat(`M${x - 1.500} 6Q${x} ${13 + (x > 0 ? wave : late) * 2} ${x + 1.500} 6Z`, 0xffeca0);
      h.light(x, 10, 13, 0xe06820);
      h.part(`M${x - 4} 2H${x + 4}L${x + 2.800} 7H${x - 2.800}Z`, STEEL, { thick: 0.7 });
    }
    // Leather, buttoned.
    h.part("M-14 -9Q-22 -32 -15 -42Q-7 -47 -4 -39L0 -8Z", 0xb03c58);
    for (const [x, y] of [[-15, -35], [-14.500, -27], [-13, -19]] as const) h.dot(x, y, 0xffc08c, 2, 2);
    h.part("M-16 -11Q0 -14 13 -11Q17 -8 15 1Q0 4.500 -14 2Q-18 -4 -16 -11Z", 0xc84c66);
    h.line("M-14 -1.500Q0 1 14 -2", AMBER, 0.9);
    // A grey suit, short legs crossed, a foot that beats time.
    h.limb([[-2, -12], [7, -12.500], [10, -5]], [3.300, 3, 2.400], 0x444c7c);
    h.limb([[-1, -13], [8, -15.500], [13.500, -11]], [3.300, 3, 2.400], 0x5c669c);
    h.at(13.500, -11, () => h.part("M-2 -1.500L1.500 -2.500Q3 -.5 6 0Q7 1.500 5.500 2.500H-1.500Z", 0x3a2c48, { thick: 0.7 }), 0.35 + wave * 0.12);
    h.part("M-7.500 -11Q-9 -17 -6 -22Q-1 -24 4 -21.800Q6 -16 4 -11Q-2 -9 -7.500 -11Z", 0x6872a8);
    h.part("M-.5 -22.500L4 -21.800Q5 -17 3.800 -13Z", 0xf8f2fc, { thick: 0.4 });
    h.flat("M1.500 -21.800L3.400 -21.500L3.700 -15L2.200 -17Z", AMBER);
    h.limb([[-4, -19.500], [2, -14], [9, -17.500 + late * 0.4]], [2.800, 2.600, 2.300], 0x545e94);
    h.part("M8.500 -25.500L12.500 -26.800L15 -18.500L11 -17.200Z", 0xffd060, { thick: 0.7 });
    h.light(12, -22, 9, 0xc08020);
    h.at(-2, -21, () => {
      h.part("M7 -19Q0 -24 -7 -20Q-12.500 -16 -11 -9Q-10 -4 -6 -3L4 -6Z", 0xa8b0d4);
      face(h, 0xf0bca0, 0x7088c8, "open");
      h.part("M-7.500 -5Q-11 -14 -7 -19.500Q0 -25 7.500 -21Q12.500 -18 10.500 -11.500Q6 -16.800 -1 -14.800Q-4.500 -13 -4.800 -5Z", 0xeceffc, { thick: 1.6 });
      h.line("M-6.500 -13.500Q-4 -19.500 3 -19.500M-4 -20.500Q2 -23 7.500 -18.500", 0xa8b0d8, 0.9);
      h.line("M0 -11.500L4.500 -10.700M6.500 -10.700L9.500 -11.500", 0x707aa4, 1.300);
      // Half awake: the lids are down.
      h.flat("M.2 -9.900H4.600V-7.600H.2ZM6.200 -9.900H9.600V-7.600H6.200Z", 0xd89880);
    }, 0.04 + wave * 0.03);
  });

const branch = (h: Hand, x: number, y: number, c: number) => {
  h.line(`M${x} ${y - 3}V${y + 3}M${x + 5} ${y + 3}V${y + 0.5}Q${x + 5} ${y - 2.200} ${x} ${y - 2.200}`, c, 1.1);
  for (const [dx, dy] of [[0, -4], [0, 4], [5, 4]] as const) h.flat(`M${x + dx - 1.800} ${y + dy}a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0 -3.600 0Z`, c);
};
/** A PR: a plate of glass with its edge alight, a branch that comes back, and room for its name. Three of them make a pile. */
export const plate = (bake: Bake, wide: number, many: boolean, c: number) =>
  bake([-wide / 2 - 1, -13, wide / 2 + 6, 10], (h) => {
    const one = (x: number, y: number, back: number, edge: number) => {
      const d = `M${x + 2.500} ${y}H${x + wide - 2.500}Q${x + wide} ${y} ${x + wide} ${y + 2.500}V${y + 15.500}Q${x + wide} ${y + 18} ${x + wide - 2.500} ${y + 18}H${x + 2.500}Q${x} ${y + 18} ${x} ${y + 15.500}V${y + 2.500}Q${x} ${y} ${x + 2.500} ${y}Z`;
      h.part(d, back, { thick: 1 });
      h.at(x + wide / 2, y + 9, () => h.at(-x - wide / 2, -y - 9, () => h.line(d, edge, 1.200)), 0, 1 - 1.400 / wide, 1 - 1.400 / 18);
    };
    const [dim, deep] = c === GREEN ? [0x129062, 0x0c5440] : c === BLUE ? [0x2058cc, 0x163680] : [0xb0246c, 0x5c1850];
    if (many) for (const n of [2, 1]) one(-wide / 2 + n * 2.200, -9 - n * 1.700, deep, dim);
    one(-wide / 2, -9, dim, c);
    h.flat(`M${-wide / 2 + 3} -7H${wide / 2 - 7}L${wide / 2 - 11} -4H${-wide / 2 + 2.500}Z`, 0xffffff, 0.13);
    branch(h, -wide / 2 + 6, 0, 0xf4fff8);
    h.light(0, 0, wide * 0.72, dim);
  });
export const INKS = { hand: GREEN, ai: BLUE, fake: PINK };

/** A bonus or a trap, around its middle: the size of a PR. */
export const perk = {
  coffee: (bake: Bake, beat: number) =>
    bake([-11, -20, 12, 11], (h) => {
      h.light(0, -2, 17, 0xb06020);
      for (const [x, late] of [[-2.500, 0], [2, 2]] as const) h.line(`M${x} -11Q${x + Math.sin((beat / 12) * TURN + late) * 2.500} -14 ${x + Math.sin((beat / 12) * TURN + late + 1) * 1.500} -17`, 0xffe0c8, 0.9);
      h.part("M-6 -7H6L4.500 9H-4.500Z", 0xf4e8f0);
      h.part("M-5.600 -2.500H5.600L4.900 4.500H-4.900Z", 0xc8703c, { thick: 0.9 });
      h.part("M-7 -10H7V-6.700H-7Z", 0x5a3050, { thick: 0.6 });
      h.line("M-2 1H2", 0xffe0a0, 1.200);
    }),
  tokens: (bake: Bake, turn: number) =>
    bake([-11, -11, 11, 11], (h) => {
      const w = Math.max(0.16, Math.abs(Math.cos((turn / 16) * Math.PI)));
      h.light(0, 0, 17, 0xc08018);
      h.at(0, 0, () => {
        h.part("M-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z", 0xf0a030);
        h.part("M-6.500 0a6.500 6.500 0 1 0 13 0a6.500 6.500 0 1 0 -13 0Z", 0xffc850, { thick: 1 });
        h.part("M-3.500 -4H3.500V-1.500H1.300V4.500H-1.300V-1.500H-3.500Z", 0xa85c20, { thick: 0.3 });
      }, 0, w, 1);
    }),
  review: (bake: Bake) =>
    bake([-11, -12, 11, 12], (h) => {
      h.light(0, 0, 18, 0x189060);
      h.part("M0 -10.500Q4 -7.500 9 -7.500Q9.500 5 0 10.500Q-9.500 5 -9 -7.500Q-4 -7.500 0 -10.500Z", 0x1c8c64);
      h.line("M0 -9Q4 -6.300 7.800 -6.200Q8 4 0 8.900Q-8 4 -7.800 -6.200Q-4 -6.300 0 -9Z", GREEN, 1);
      h.line("M-4 -.5L-1 3L4.500 -3.500", 0xf4fff8, 2.200);
    }),
  context: (bake: Bake) =>
    bake([-13, -14, 13, 11], (h) => {
      h.light(0, 0, 18, 0x90305c);
      for (const [i, a] of [0.16, -0.12, 0.05].entries()) h.at(i - 1, 4 - i * 3, () => {
        h.part("M-9 -6H8V6H-9Z", [0xb0a4cc, 0xccc0e0, 0xf0e8f8][i]!, { thick: 0.8 });
        if (i === 2) for (const y of [-3.500, -1, 1.500, 4]) h.line(`M-7 ${y}H${y > 3 ? -1 : 5}`, 0x9084b8, 0.8);
      }, a);
      h.part("M4 -12.500L11.500 0H-3.500Z", AMBER, { thick: 0.9 });
      h.line("M4 -8.500V-5M4 -2.500V-2.300", 0x3a1c30, 1.700);
    }),
};
