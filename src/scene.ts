/**
 * The game in fine pixels, in a city that is alive: the state of the rules, in sprites made at the size they are
 * shown (art.ts, kit.ts), over the streets of scenery.ts. Many pictures for each move, light added to what is behind,
 * and a wet road that hands it back. `draw` depends on what it is given and nothing else: what moves by itself follows
 * the ticks of the run.
 */
import { COFFEE, COST, JUMP, MOVED, SIGHT, SPRINT, bugBox, pacing, settled, speed, turned, type Course, type Perk, type Obstacle, type Run } from "./rules.ts";
import { typeset } from "./font.ts";
import { canvasOf, css, hex, mix, some, wrap, type Rgb, type Sprite } from "./pixels.ts";
import * as art from "./art.ts";
import { bayer, halo, makeKit, tone, type Picture } from "./kit.ts";
import { WIDE, hologram, lightning, makeScenery, type Layer, type Scenery } from "./scenery.ts";

const REACH = 11, // characters of code lit up on each side
  { hand: GREEN, ai: BLUE, fake: PINK } = art.INKS,
  AMBER = 0xffb648,
  RED = 0xff4a48,
  WHITE = 0xfff4fa,
  BOLTS = 5, // shapes of lightning
  DARK: Rgb = [20, 12, 44];

/** What game.ts tells about a run, at each picture. The scene draws it, and decides nothing. */
export interface View {
  s: Run;
  course: Course;
  /** The size in view, the height under the ground line, the left edge. */ W: number;
  H: number;
  under: number;
  cam: number;
  dark: boolean;
  /** "Reduce motion". */ calm: boolean;
  /** Waiting for the first press. */ idle: boolean;
  /** No run going on: time to make sprites. */ resting: boolean;
  /** Where the player has been, and whether the AI had the controls. */ trail: [number, number, boolean][];
  bot: { x: number; y: number; k: number; m: number; near: number; fed: boolean };
  crew?: { kind: "vibe" | "exec"; x: number; y: number; text: string };
  /** The breach under way: what its sign says, and how hard the storm rages, up to 1. */ breach?: { text: string; storm: number };
  coins: { x: number; y: number; k: number; a: number }[];
  /** What was picked up, by its place in the course: when, by whom, and what it did. */
  taken: Map<number, { n: number; ai: boolean; bad: boolean; said: string }>;
  /** The code lit up behind the run, around `mid`: rows of characters 8 units wide, from their top left, fading from 1 to 0. */
  lit: { x: number; y: number; mid: number; text: string; kind: string; left: number }[];
}

/** Gives the function that draws a view in the canvas. */
export function makeScene(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d", { alpha: false })!;
  let sprites = new Map<string, Picture>(),
    lights = new Map<string, Sprite>(),
    scenery: Scenery,
    bake: ReturnType<typeof makeKit>,
    made = "",
    ahead: (() => void)[] = [], // sprites still to make
    resting = false,
    k = 1, // pixels in a unit
    loud = 1; // letters twice as big where pixels are too fine to read, on a phone
  const known = (key: string, make: () => Picture) => {
    let one = sprites.get(key);
    if (!one) sprites.set(key, (one = make()));
    return one;
  };
  const mirrored = ({ c, x, y, lights }: Picture): Picture => {
    const out = canvasOf(c.width, c.height),
      pen = out.getContext("2d")!;
    pen.scale(-1, 1);
    pen.drawImage(c, -c.width, 0);
    return { c: out, x: c.width - x, y, lights: lights.map(([lx, ly, r, q]) => [-lx, ly, r, q]) };
  };
  /** Words around their middle, in an outline unless they are flat. */
  const letters = (text: string, c: number, o: { bold?: boolean; flat?: boolean; tiny?: boolean; glow?: boolean; size?: number }): Picture => {
    const line = typeset(o.tiny ? text.toUpperCase() : text, o),
      out = canvasOf(line.length + 2, o.tiny ? 7 : 10),
      pen = out.getContext("2d")!;
    const dab = (colour: (y: number) => Rgb, d: number, size: number) =>
      line.forEach((dots, x) => {
        for (let y = 0; y < 8; y++)
          if ((dots >> y) & 1) {
            pen.fillStyle = css(colour(y));
            pen.fillRect(x + 1 + d, y + 1 + d, size, size);
          }
      });
    if (!o.flat) dab(() => DARK, -1, 3);
    dab((y) => (o.flat ? hex(c) : tone(hex(c), y < 3 ? 0.35 : 0)), 0, 1);
    const size = o.size ?? 1,
      grown = canvasOf(out.width * size, out.height * size),
      last = grown.getContext("2d")!;
    last.imageSmoothingEnabled = false;
    last.drawImage(out, 0, 0, grown.width, grown.height);
    return { c: grown, x: grown.width >> 1, y: grown.height >> 1, lights: o.glow ? [[0, 0, Math.round(line.length * size * 0.7) + 5, c]] : [] };
  };

  const player = (name: string, scared: boolean, eyes: art.Eyes, flat: boolean) =>
    known(`hero ${name} ${scared} ${eyes} ${flat}`, () => {
      const one = art.hero(bake, art.postures.get(name)!, scared, eyes);
      if (!flat) return one;
      // On its back.
      const out = canvasOf(one.c.height, one.c.width),
        pen = out.getContext("2d")!;
      pen.setTransform(0, -1, 1, 0, 0, one.c.width);
      pen.drawImage(one.c, 0, 0);
      return { c: out, x: one.y, y: one.c.width - one.x + Math.round(9 * k), lights: [] };
    });
  const machine = (m: number, fed: boolean, hum: number) => known(`robot ${m} ${fed} ${hum}`, () => art.robot(makeKit(k * (0.8 + m * 0.9)), m, fed, hum));
  /** `rings` is how far a centipede has grown: none for a mere bug, up to 6. */
  const insect = (step: number, back: boolean, rings = 0) =>
    known(`bug ${step} ${back} ${rings}`, () => {
      const one = rings ? art.centipede(bake, step, rings) : art.bug(bake, step);
      return back ? mirrored(one) : one;
    });
  const bolt = (i: number) => known(`bolt ${i}`, () => ({ ...lightning(scenery.horizon, i), lights: [] }));
  const wasp = (beat: number) => known(`wasp ${beat}`, () => art.wasp(bake, beat / 6));
  const colleague = (kind: "vibe" | "exec", beat: number) => known(`${kind} ${beat}`, () => art[kind](bake, beat));
  /** Makes what moves, one sprite at a time, while the game waits: a run then hardly ever has to. */
  const prepare = () => {
    const next = resting && ahead.pop();
    if (!next) return;
    next();
    setTimeout(prepare, 4);
  };

  const draw = (v: View) => {
    const { s, course, W, H, cam, calm, dark, bot } = v,
      [w, h] = [canvas.width, canvas.height],
      ground = Math.round((H - v.under) * (h / H)),
      now = `${w} ${h} ${W} ${dark}`;
    if (made !== now) {
      made = now;
      k = w / W;
      loud = canvas.clientWidth / w < 0.85 ? 2 : 1;
      sprites = new Map();
      lights = new Map();
      bake = makeKit(k);
      scenery = makeScenery(w, h, ground, dark);
      ahead = [
        ...Array.from({ length: 104 }, (_, i) => () => machine(1 - (i >> 3) / 12, false, (i & 7) / 8)),
        ...Array.from({ length: 24 }, (_, i) => () => colleague(i & 1 ? "vibe" : "exec", (i >> 1) / 12)),
        ...Array.from({ length: 24 }, (_, i) => () => insect(i >> 1, !(i & 1))),
        ...Array.from({ length: 34 }, (_, i) => () => insect(i < 24 ? i >> 1 : 0, !(i & 1), i < 24 ? 6 : (i - 22) >> 1)),
        ...Array.from({ length: 6 }, (_, i) => () => wasp(i)),
        ...Array.from({ length: BOLTS }, (_, i) => () => bolt(i)),
        ...[...art.postures.keys()].map((name) => () => player(name, false, "open", false)),
      ]; // the last one first
      resting = false; // made again from here, if the game waits
    }
    const rested = resting;
    resting = v.resting;
    if (resting && !rested) setTimeout(prepare, 100);
    const { look, horizon } = scenery,
      tick = calm ? 0 : s.n,
      left = Math.round(cam * k),
      end = cam + W + 40;
    // The course slides by whole pixels, all of it together; what moves by itself is rounded in the window.
    const at = (x: number) => Math.round(x * k) - left,
      on = (x: number) => Math.round((x - cam) * k),
      up = (y: number) => ground - Math.round(y * k);
    const fill = (c: Rgb | string, x: number, y: number, fw: number, fh: number) => {
      g.fillStyle = typeof c === "string" ? c : css(c);
      g.fillRect(x, y, fw, fh);
    };
    /** Adds light to what is there. */
    const shine = (px: number, py: number, r: number, c: number, much = 1) => {
      const key = `${r} ${c}`;
      let one = lights.get(key);
      if (!one) lights.set(key, (one = halo(r, c)));
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = much * (dark ? 1 : 0.7); // the day leaves less to add
      g.drawImage(one.c, px - one.x, py - one.y);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
    };
    /** A sprite over its own light. */
    const put = (one: Picture, px: number, py: number) => {
      for (const [x, y, r, c] of one.lights) shine(px + x, py + y, r, c);
      g.drawImage(one.c, px - one.x, py - one.y);
    };
    const word = (text: string, px: number, py: number, c: number, o: Parameters<typeof letters>[2] = { bold: true }) =>
      put(known(`word ${text} ${c} ${o.bold} ${o.flat} ${o.tiny} ${o.glow} ${o.size}`, () => letters(text, c, o)), px, py);
    /** A pane of dark glass, its edge alight. */
    const glass = (x: number, y: number, bw: number, bh: number, c: number) => {
      shine(x + (bw >> 1), y + (bh >> 1), Math.round(bw * 0.6), c, 0.45);
      fill(DARK, x + 1, y, bw - 2, bh);
      fill(DARK, x, y + 1, bw, bh - 2);
      fill(tone(hex(c), 0.2), x + 2, y + 1, bw - 4, 1);
      fill(tone(hex(c), -0.25), x + 2, y + bh - 2, bw - 4, 1);
      fill(hex(c), x + 1, y + 2, 1, bh - 4);
      fill(hex(c), x + bw - 2, y + 2, 1, bh - 4);
      for (let i = 2; i < bh - 2; i++) fill(mix([54, 34, 96], [30, 20, 64], i / bh), x + 2, y + i, bw - 4, 1);
    };

    // Behind: the sky, then each layer at its own pace.
    const slide = ({ c, y, pace, drift }: Layer) => {
      for (let x = -wrap(left * pace + ((drift ?? 0) * tick) / 120, WIDE); x < w; x += WIDE) g.drawImage(c, x, y);
    };
    g.drawImage(scenery.sky, 0, 0);
    // One flash at most every 170 ticks, that only fades: nothing that strobes.
    const storm = v.breach?.storm ?? 0,
      slot = Math.floor(tick / 170),
      flash = !calm && storm > 0.6 && some(slot * 7 + 3) < 0.75 ? Math.max(0, 1 - (tick % 170) / 36) : 0;
    for (const [i, layer] of scenery.layers.entries()) {
      if (i === scenery.towers && storm) {
        // The storm rolls in from above, over the sky and its clouds. Lightning lights them, then falls behind the towers.
        g.globalAlpha = storm;
        g.drawImage(scenery.storm.sky, 0, 0);
        g.globalAlpha = 1;
        const { clouds } = scenery.storm;
        slide({ ...clouds, y: clouds.y - Math.round((1 - storm) * clouds.c.height) });
        if (flash) {
          const one = bolt(slot % BOLTS),
            x = Math.round((0.12 + some(slot + 50) * 0.8) * w);
          shine(x, Math.round(horizon * 0.35), Math.round(horizon * 0.9), 0xc890ff, flash);
          g.globalAlpha = Math.min(1, flash * 1.5);
          g.drawImage(one.c, x - one.x, 0);
          g.globalAlpha = 1;
        }
      }
      if (i === scenery.ghosts) {
        const beat = (Math.floor(tick / 7) % 16) / 2,
          fish = known(`carp ${beat}`, () => ({ ...hologram(scenery.big, beat), lights: [] })),
          span = w + 460,
          [x, y] = [wrap(w * 0.58 + tick / 9 - left * 0.08, span) - 230, Math.round(horizon * 0.28 + Math.sin(tick / 90) * 6)];
        shine(x, y, Math.round(96 * scenery.big), 0x1c8ca8, 0.7);
        g.globalAlpha = 0.9;
        g.drawImage(fish.c, x - fish.x, y - fish.y);
        g.globalAlpha = 1;
      }
      slide(layer);
    }
    // A sign that is about to give up.
    const { front, signs } = scenery,
      tired = signs[3];
    if (tired && some(Math.floor(tick / 40)) > 0.74) {
      g.globalAlpha = 0.55;
      fill(DARK, wrap(tired.x - Math.floor(left * front.pace), WIDE), front.y + tired.y, tired.w, tired.h);
      g.globalAlpha = 1;
    }
    // The road is wet: the street hangs upside down in it, and trembles.
    const deep = ground - horizon;
    for (let y = 0; y < deep; y++) {
      fill(tone(hex(look.wet), 0.06 - (y / deep) * 0.24), 0, horizon + y, w, 1);
      const from = front.c.height - 1 - Math.floor(y * 1.8);
      if (from < 0) continue;
      g.globalAlpha = (dark ? 0.72 : 0.56) * (1 - y / deep) ** 0.6;
      const slid = wrap(left * front.pace + Math.round(Math.sin(y * 1.3 + tick / 16) * (0.5 + y / 12)), WIDE);
      for (let x = -slid; x < w; x += WIDE) g.drawImage(front.c, 0, from, WIDE, 1, x, horizon + y, WIDE, 1);
    }
    g.globalAlpha = 1;
    // A dashed line down the middle, and a kerb: what the road is.
    const paint = mix(hex(look.haze), [255, 240, 240], 0.4);
    for (let x = -wrap(left * 0.55, 64); x < w; x += 64) fill(mix(paint, hex(look.wet), 0.35), x, horizon + Math.round(deep * 0.5), 30, 2);
    fill(tone(hex(look.near), 0.34), 0, horizon, w, 1);
    g.drawImage(scenery.veil, 0, 0);

    if (storm) {
      // The whole street darkens, to violet for red monsters to stand out, but nothing of what is played; lightning gives it back for a moment.
      g.globalAlpha = storm * (1 - flash * 0.7);
      g.globalCompositeOperation = "multiply";
      fill(dark ? [132, 104, 168] : [104, 80, 140], 0, 0, w, ground);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      if (!calm)
        for (let i = 0; i < 34 * storm; i++) {
          // Embers.
          const t = (tick / (260 + some(i) * 200) + some(i + 40)) % 1,
            x = wrap(some(i + 80) * 1400 - left * 0.5 + Math.sin(t * 9 + i) * 8, w);
          g.globalAlpha = (1 - t) * 0.9;
          fill(i % 3 ? [255, 132, 60] : [255, 206, 120], x, Math.round(ground - 4 - t * horizon * 0.9), i % 4 ? 1 : 2, i % 4 ? 1 : 2);
        }
      g.globalAlpha = 1;
    }

    // The walkway, open where a conflict is.
    const items = course.items.filter((i) => i.x + i.w + 60 > cam && i.x - MOVED < end),
      holes = items.filter((i) => i.kind === "conflict");
    for (let x = -wrap(left, scenery.tile); x < w; x += scenery.tile) g.drawImage(scenery.soil, x, ground);
    for (const { x, w: gap } of holes) {
      const [a, b] = [at(x), at(x + gap)],
        mid = (a + b) >> 1;
      for (let y = ground; y < h; y++) fill(mix([32, 14, 52], [168, 30, 84], Math.floor(((y - ground) / (h - ground)) * 10) / 10), a, y, b - a, 1);
      // Two torn ends, and what is left of the wires.
      for (const [edge, way] of [[a, 1], [b, -1]] as const) {
        for (let y = 0; y < h - ground; y++) {
          const out = Math.floor(some(y >> 2) * 4);
          fill(tone(hex(look.under), 0.1 - y / 160), way > 0 ? edge : edge - out, ground + y + 2, out, 1);
        }
        fill(hex(RED), way > 0 ? edge - 2 : edge, ground, 2, 9);
        shine(edge, ground + 4, 13, RED, 0.8);
      }
      for (let px = a; px < b; px++) {
        const top = h - 7 + Math.round(Math.sin((px + left) / 9 + tick / 26) * 1.6 + Math.sin((px + left) / 4.1 - tick / 17));
        fill([255, 214, 160], px, top, 1, 1);
        fill([255, 110, 120], px, top + 1, 1, 2);
        fill([224, 44, 104], px, top + 3, 1, 12);
      }
      shine(mid, h, Math.round((b - a) * 0.6), 0xd02c60, 0.8);
      for (const [i, [text, c]] of ([["<<<you", GREEN], ["=====", 0xc8b8e8], [">>>main", RED]] as const).entries())
        if (ground + 14 + i * 12 < h - 10) word(text, mid, ground + 15 + i * 12, c, {});
    }

    // Where a PR is taken, the world shows the code it is made of.
    const cell = 8 * k;
    for (const { x, y, mid, text, kind, left: rest } of v.lit) {
      const c = rest > 0.86 ? WHITE : kind === "it" ? BLUE : kind === "bad" ? PINK : GREEN,
        [top, low] = [up(y), up(y - 16)],
        first = Math.round((x - mid) / 8);
      for (let j = 0; j < text.length; j++) {
        if (text[j] === " " || Math.abs(first + j) > REACH) continue;
        const [px, next] = [at(mid) + Math.round((first + j) * cell), at(mid) + Math.round((first + j + 1) * cell)];
        g.globalAlpha = Math.min(1, rest * 1.6) * 0.84;
        fill(DARK, px, top, next - px, low - top);
        g.globalAlpha = Math.min(1, rest * 2);
        const one = known(`code ${text[j]} ${c}`, () => letters(text[j]!, c, { bold: true, flat: true }));
        g.drawImage(one.c, ((px + next) >> 1) - one.x, ((top + low) >> 1) - one.y);
      }
    }
    g.globalAlpha = 1;

    // The end of a sprint: a beam up to the sky, and its name.
    for (let i = Math.max(1, Math.floor(cam / SPRINT)); i * SPRINT < end; i++) {
      const x = at(i * SPRINT),
        text = `Sprint ${i + 1}`,
        long = typeset(text, { bold: true }).length * loud + 12,
        high = 8 * loud + 10;
      for (let n = 1; n < 6; n++) {
        g.globalAlpha = 0.09;
        fill([255, 200, 236], x - n * 2, 0, n * 4, ground);
      }
      g.globalAlpha = 1;
      for (let y = ground - 1; y > -8; y -= 9) fill(hex(WHITE), x - 1, y - 6, 2, 6);
      glass(x + 6, up(150) - (high >> 1), long, high, 0xffa8e0);
      word(text, x + 6 + (long >> 1), up(150), WHITE, { bold: true, size: loud });
    }

    const shadow = (px: number, x: number, r: number) => {
      const half = Math.max(3, Math.round(r * k));
      if (holes.some((i) => x > i.x && x < i.x + i.w)) return;
      g.globalAlpha = 0.42;
      fill(DARK, px - half + 3, ground, half * 2 - 6, 4);
      fill(DARK, px - half, ground + 1, half * 2, 2);
      g.globalAlpha = 1;
    };
    const bug = (it: Obstacle) => {
      const [left, bottom, wide, tall] = bugBox(it, s),
        x = left + wide / 2,
        back = Math.cos(pacing(it, s.n)) > 0,
        step = Math.floor(s.n / 2.5) % 12,
        p = it.mutant ? settled(it, s.x) : 0;
      if (it.kind === "wasp") {
        // Its shadow comes first, then it dives from the sky, and flies off to the left.
        shadow(on(x), x, 6 + 8 * p);
        return put(wasp((tick >> 1) % 6), on(x), up(bottom + tall / 2 + H * (1 - p) ** 2));
      }
      const growing = p > 0 && p < 1 && !calm;
      shadow(on(x), x, 11 + 12 * p);
      if (growing) shine(on(x), up(8), Math.round((20 + 26 * Math.sin(p * Math.PI)) * k), RED);
      put(growing ? insect(0, back, Math.ceil(p * 5)) : insect(step, back, p && 6), on(x), ground + 1);
    };
    /** A calendar event, hanging from the sky: a banner of lamps that nobody declined. */
    const event = (x: number, wide: number, b: number, title: string, c: number) => {
      const [a, z, low] = [at(x), at(x + wide), up(b)],
        [lw, colour] = [z - a, hex(c)],
        middle = (a + z) >> 1;
      if (low < 0) return;
      shine(middle, low, Math.round(lw * 0.7), c, 0.7);
      fill(DARK, a - 1, 0, lw + 2, low + 1);
      const inside = known(`event ${lw} ${c} ${low}`, () => {
        const out = canvasOf(lw, low),
          pen = out.getContext("2d")!;
        const dab = (q: Rgb, x: number, y: number, dw: number, dh: number) => {
          pen.fillStyle = css(q);
          pen.fillRect(x, y, dw, dh);
        };
        for (let y = 0; y < low; y++) dab(mix([40, 22, 66], tone(colour, -0.35), Math.max(0, 1 - (low - y) / 130) ** 2 * 0.62), 0, y, lw, 1);
        // Hours, and the other meetings of the day.
        for (let y = low - 52, i = 0; y > -20; y -= 20, i++) {
          dab(mix([40, 22, 66], colour, 0.34), 7, y, lw - 14, 1);
          if (some(i + wide) < 0.3) continue;
          const [bx, busy] = [9 + Math.round(some(i) * (lw - 58)), hex([0x5a78e8, 0xb478ff, 0xff6ca8, 0x40b8c8][i & 3]!)];
          dab(tone(busy, -0.35), bx, y - 14, 40, 11);
          dab(tone(busy, 0.15), bx, y - 14, 2, 11);
          dab(tone(busy, 0.3), bx + 5, y - 11, 20, 1);
          dab(tone(busy, 0.05), bx + 5, y - 8, 12, 1);
        }
        for (const [x, t] of [[0, 0.1], [1, 0.45], [2, -0.2], [lw - 3, -0.2], [lw - 2, 0.45], [lw - 1, 0.1]] as const) dab(tone(colour, t), x, 0, 1, low);
        for (const [y, t] of [[1, 0.1], [2, 0.5], [3, -0.2]] as const) dab(tone(colour, t), 0, low - y, lw, 1);
        dab(tone(colour, 0.1), 3, low - 17, lw - 6, 14);
        dab(tone(colour, 0.4), 3, low - 17, lw - 6, 1);
        return { c: out, x: 0, y: 0, lights: [] };
      });
      g.drawImage(inside.c, a, 0);
      const guests = known("guests", () =>
        bake([-24, -13, 24, 1], (h) => {
          for (const [i, shirt] of [0x5a78e8, 0xb478ff, 0xff8a6c].entries()) {
            const gx = i * 15 - 15;
            h.part(`M${gx - 5.500} 0Q${gx - 5.500} -5 ${gx} -5T${gx + 5.500} 0Z`, shirt, { thick: 0.7 });
            h.part(`M${gx - 3} -8a3 3.200 0 1 0 6 0a3 3.200 0 1 0 -6 0Z`, [0xe8b094, 0xa06850, 0xd09878][i]!, { thick: 0.7 });
            h.part(`M${gx - 3.300} -8Q${gx - 3} -12 ${gx + 0.500} -11.800Q${gx + 3.600} -11.500 ${gx + 3.300} -8.500Q${gx} -10.500 ${gx - 3.300} -8Z`, [0x3a2a58, 0x2a2038, 0xc8743c][i]!, { thick: 0.5 });
          }
        }),
      );
      put(guests, middle, low - 19);
      word(title, middle, low - 9, 0x2a1434, { bold: true, flat: true });
    };

    for (const it of items) {
      const { x, w: wide, kind } = it;
      if (kind === "standup") event(x, wide, 92, "Stand-up", 0xff8a5c);
      if (it.bug) bug(it);
      else if (kind === "meeting") {
        const p = it.twist ? settled(it, s.x) : 1,
          q = 1 - p;
        // Where it will land, hatched.
        if (it.twist) for (let px = at(x); px < at(x + wide); px++) for (let y = 0; y < 5; y++) fill(((px + left - y) & 7) < 4 ? hex(AMBER) : DARK, px, ground + y, 1, 1);
        event(x + (it.twist === "move" ? MOVED * q : 0), it.twist === "extend" ? 80 + (wide - 80) * p : wide, 50 + (it.twist === "add" ? 400 * q * q : 0), "Meeting", 0xffc048);
      } else if (kind === "legacy") {
        const beat = (tick >> 5) & 1;
        put(known(`legacy ${beat}`, () => art.legacy(bake, beat)), at(x), ground + 1);
      } else if (kind === "debt") put(known(kind, () => art.debt(bake)), at(x), ground + 1);
      else if (kind === "prod") {
        const beat = Math.floor(tick / 3.5) % 12;
        put(known(`prod ${beat}`, () => art.prod(bake, beat)), at(x), ground + 1);
        if (!calm)
          for (let i = 0; i < 5; i++) {
            const t = (tick / 90 + some(i)) % 1;
            fill([255, 190, 110], at(x + 11 + Math.sin(t * 6 + i * 2) * 7), up(66 + t * 44), t < 0.5 ? 2 : 1, 1);
          }
        word("PROD", at(x + 11), up(3), 0xff9a90, { tiny: true, flat: true });
      }
    }
    for (const { kind, x } of items)
      if (kind === "debt") for (const [text, dx, dy] of [["TODO", 15, 18], ["FIXME", 13.5, 6.4], ["HACK", 38, 17.4], ["LATER", 39.5, 6.4]] as const) word(text, at(x + dx), up(dy), 0xfff0dc, { tiny: true, flat: true });

    if (v.crew) {
      const { kind, x, y } = v.crew,
        beat = (Math.floor(tick / 5) % 12) / 12;
      if (kind === "vibe") shadow(on(x), x, 18);
      put(colleague(kind, beat), on(x), up(y));
    }

    /** A PR: a plate, and its name. */
    const chip = (x: number, y: number, n: number, fake: boolean) => {
      const c = fake ? PINK : n > 1 ? BLUE : GREEN,
        one = known(`plate ${n} ${c}`, () => art.plate(bake, n > 1 ? 58 : 42, n > 1, c));
      if (!fake) {
        put(one, x, y);
        return word(`PR${n > 1 ? `×${n}` : ""}`, x + Math.round(5.5 * k), y, WHITE);
      }
      // It does not hold together: it slips, and the R is the wrong way round.
      const slip = Math.floor(tick / 9) % 7 === 0 ? 2 : 0;
      put(one, x + slip, y);
      const [p, r] = [known("P", () => letters("P", WHITE, { bold: true })), known("R back", () => mirrored(letters("R", WHITE, { bold: true })))];
      g.drawImage(p.c, x + Math.round(2 * k), y - p.y);
      g.drawImage(r.c, x + Math.round(2 * k) + p.c.width - 1, y - r.y);
      for (const [dx, dy, late] of [[21, -9, 0], [-20, 8, 1], [14, 11, 2]] as const) star(x + Math.round(dx * k), y + Math.round(dy * k), 2 + (((tick >> 4) + late) % 3) * 2, 0xffe070);
    };
    /** A star of light. */
    const star = (px: number, py: number, r: number, c: number) => {
      shine(px, py, r + 5, c, 0.8);
      for (let i = 0; i <= r; i++) {
        const arm = i === 0 ? r : i < r / 2 ? 1 : 0;
        fill(hex(c), px - arm, py - i, arm * 2 + 1, 1);
        fill(hex(c), px - arm, py + i, arm * 2 + 1, 1);
      }
      fill("#fff", px, py, 1, 1);
    };
    course.prs.forEach((p, i) => {
      if (p.x + p.w + 60 < cam || p.x > end) return;
      const [x, y] = [at(p.x + p.w / 2), up(p.y + p.h / 2)],
        taken = v.taken.get(i),
        float = calm ? 0 : Math.round(Math.sin(s.n / 18 + i) * 1.6);
      if (!taken) {
        const fake = p.perk === "fake" || turned(p, s);
        if (fake || !p.perk) return chip(x, y + float, fake ? 1 : p.n, fake);
        const perk = p.perk as Exclude<Perk, "fake">,
          beat = perk === "tokens" ? Math.floor(tick / 4.5) % 16 : perk === "coffee" ? Math.floor(tick / 7) % 12 : 0;
        return put(known(`${perk} ${beat}`, () => art.perk[perk](bake, beat)), x, y + float);
      }
      // What it was worth rises, in a ring of light that opens and a few pixels.
      const age = (s.n - taken.n) / 120,
        c = taken.bad ? PINK : taken.ai ? BLUE : p.perk ? AMBER : GREEN;
      if (!calm && age < 0.5) {
        const t = 1 - (1 - age * 2) ** 3,
          r = (8 + t * 34) * k;
        shine(x, y, Math.round(30 * k), c, 1 - age * 2);
        for (let j = 0; j < 40; j++) {
          const a = (j / 40) * Math.PI * 2;
          if (some(j + i) > age * 2) fill(tone(hex(c), 0.5 - age), x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r * 0.9), 2, 2);
        }
        for (let j = 0; j < 14; j++) {
          const a = some(j + i * 3) * Math.PI * 2,
            far = t * (14 + some(j + 60) * 34) * k,
            size = age < 0.25 ? 3 : 2;
          fill(hex(j % 3 ? c : WHITE), x + Math.round(Math.cos(a) * far), y + Math.round(Math.sin(a) * far + age * age * 60 * k), size, size);
        }
      }
      if (taken.said || age < 0.9) word(taken.said || `+${p.n}`, x, y - Math.round((calm ? 18 : 10 + 14 * Math.min(1, age * 3)) * k), taken.said ? (taken.bad ? PINK : WHITE) : c, { bold: true, glow: true, size: loud });
    });

    // Trails: beads for the hand, a ribbon for the AI, both fading.
    let next = -Infinity;
    for (const [x, y, ai] of v.trail) {
      if (x < next) continue;
      next = x + (ai ? 3 : 9);
      const [px, py, rest] = [at(x), up(-y), Math.max(0.08, Math.min(1, (x - cam) / (s.x - cam)))];
      g.globalAlpha = rest * (ai ? 0.8 : 0.9);
      if (!ai) fill(hex(dark ? GREEN : 0x20a878), px, py, 3, 2);
      else {
        const long = Math.round((x + 3) * k) - Math.round(x * k);
        for (const [d, tall, c] of [[-5, 11, 0x2c60e0], [-3, 7, BLUE], [-1, 3, WHITE]] as const) fill(hex(c), px, py + d, long, tall);
      }
    }
    g.globalAlpha = 1;

    // The red of the end, rising from the left.
    if (bot.near) {
      const wide = Math.round(130 * bot.near);
      g.fillStyle = css([236, 36, 84]);
      for (let x = 0; x < wide; x += 3) {
        g.globalAlpha = Math.round((1 - x / wide) * 9) / 18;
        g.fillRect(x, 0, 3, h);
      }
      g.globalAlpha = 1;
    }
    // The AI, bigger and redder as it gains.
    const m = 1 - Math.round((1 - bot.m) * 12) / 12;
    if (bot.y < 60) shadow(on(bot.x), bot.x, 13 * bot.k);
    const hum = (Math.floor(tick / 5) % 8) / 8;
    put(machine(m, bot.fed, hum), on(bot.x), up(bot.y));

    // The player.
    const cool = s.ai && !s.dead,
      scared = !cool && (s.lead < 30 || s.tokens < COST || !!s.dead),
      flat = !!s.dead && !["replaced", "quota", "conflict"].includes(s.dead),
      // How far it has come since it last was in the air, on the ground, or at the hands of the other: postures melt over that.
      since = (was: (y: number, ai: boolean) => boolean) => {
        const p = v.trail.findLast(([, y, ai]) => was(-y - 14, ai));
        return p ? s.x - p[0] : Infinity;
      },
      melt = (far: number, over: number) => (calm ? 4 : Math.min(4, Math.floor((far / over) * 5))),
      stride = Math.floor(wrap((s.x / 13 / (Math.PI * 2)) * art.STRIDE, art.STRIDE)),
      eyes = s.dead ? "out" : scared ? "wide" : tick % 400 > 388 ? "shut" : "open",
      name = (() => {
        if (s.dead) return s.dead === "conflict" ? "fall" : "gone";
        if (v.idle) return "idle";
        if (s.ground) {
          const t = melt(since((y) => y > 1), 42);
          return `run ${t < 4 ? stride & ~1 : stride} ${t}`;
        }
        if (!cool) return `hop ${Math.round(Math.max(0, Math.min(1, 0.5 - s.vy / (JUMP * 2))) * 12)}`;
        const t = melt(since((_, ai) => !ai), 24);
        return `fly ${Math.round(Math.max(0, Math.min(1, s.vy / 300 + 0.35)) * 4)} ${t < 4 ? 0 : (tick >> 1) % 8} ${s.vy > 0} ${t}`;
      })(),
      figure = player(name, scared, eyes, flat),
      [hx, hy] = [on(s.x), up(s.y) + 1];
    if (s.y < 160) shadow(hx, s.x, s.y > 60 ? 8 : 13);
    // What it leaves behind while the AI has the controls.
    if (cool && !calm) {
      for (const j of [3, 2, 1]) {
        const p = v.trail.findLast(([x, , ai]) => ai && x < s.x - j * 13);
        g.globalAlpha = 0.46 - j * 0.11;
        if (p) g.drawImage(figure.c, on(p[0]) - figure.x, up(-p[1] - 14) + 1 - figure.y);
      }
      g.globalAlpha = 1;
      shine(hx, hy - Math.round(22 * k), Math.round(40 * k), 0x2c6cf0, 0.8);
    } else if (!s.dead) shine(hx + 2, hy - Math.round(24 * k), Math.round(34 * k), 0x188058, 0.6);
    put(figure, hx, hy);
    for (const c of v.coins) {
      const [x, y, r] = [on(c.x), up(c.y), Math.max(2, Math.round(5 * c.k * k))],
        thin = Math.max(1, Math.round(r * Math.abs(Math.cos(c.a))));
      shine(x, y, r + 4, 0xc08018, 0.7);
      fill(DARK, x - thin - 1, y - r + 1, thin * 2 + 2, r * 2 - 2);
      fill(DARK, x - thin, y - r - 1, thin * 2, r * 2 + 2);
      fill([240, 160, 48], x - thin, y - r, thin * 2, r * 2);
      fill([255, 226, 140], x - thin + 1, y - r + 1, Math.max(1, thin), r * 2 - 2);
    }

    // The gauge: tokens, and the coffee left above them.
    const full = Math.round(30 * k),
      [bx, by] = [hx - (full >> 1), hy - Math.round(61 * k)],
      low = s.tokens < COST,
      bar = (y: number, tall: number, much: number, c: number) => {
        const long = Math.round(Math.max(0, much) * full);
        fill(DARK, bx - 2, y - 1, full + 4, tall + 2);
        fill(DARK, bx - 1, y - 2, full + 2, tall + 4);
        fill([70, 52, 112], bx, y, full, tall);
        shine(bx + (long >> 1), y + 1, Math.round(long * 0.5) + 5, c, 0.6);
        fill(hex(c), bx, y, long, tall);
        fill(tone(hex(c), 0.55), bx, y, long, 1);
      };
    bar(by, 4, s.tokens / 100, low ? RED : BLUE);
    if (s.slow) bar(by - 7, 2, s.slow / COFFEE, AMBER);
    if (s.guard) for (const [c, d] of [[DARK, 1], [hex(GREEN), 0]] as const) for (let i = 0; i < 8; i++) fill(c, bx + full + 5 + i - d, by + (i < 3 ? i : 5 - i) - d, 2 + d * 2, 2 + d * 2);

    if (v.crew) {
      const { text, x, y, kind } = v.crew,
        bw = typeset(text, { bold: true }).length * loud + 14,
        bh = 8 * loud + 11,
        // Beside the player, for the gauge to stay in view.
        l = Math.max(2, Math.min(Math.max(on(x - 40) - (bw >> 1), hx + Math.round(24 * k)), w - bw - 2)),
        t = Math.max(2, up(y + (kind === "vibe" ? 80 : 74)) - (bh >> 1)),
        tip = Math.max(l + 5, Math.min(l + bw - 12, on(x) - 8)),
        c = kind === "vibe" ? 0xc88cff : 0xffa860;
      glass(l, t, bw, bh, c);
      for (let i = 0; i < 6; i++) {
        fill(DARK, tip + i - 1, t + bh - 2 + i, 9 - i, 1);
        fill(hex(c), tip + i, t + bh - 2 + i, Math.max(1, 7 - i), 1);
        fill([30, 20, 64], tip + i + 1, t + bh - 2 + i, Math.max(0, 5 - i), 1);
      }
      word(text, l + (bw >> 1), t + (bh >> 1) + 1, WHITE, { bold: true, size: loud });
    }

    // A breach: a sign over the street, between two lamps.
    if (v.breach) {
      const bw = typeset(v.breach.text, { bold: true }).length * loud + 50,
        bh = 8 * loud + 13,
        [l, t] = [(w - bw) >> 1, 6],
        much = 0.7 + 0.3 * Math.sin(tick / 20);
      glass(l, t, bw, bh, RED);
      for (const x of [l + 12, l + bw - 13]) {
        shine(x, t + (bh >> 1), 26, RED, much);
        // A warning sign: a triangle, and its mark.
        for (let i = 0; i < 9; i++) fill(hex(AMBER), x - (i >> 1), t + (bh >> 1) - 5 + i, (i >> 1) * 2 + 1, 1);
        fill(DARK, x, t + (bh >> 1) - 2, 1, 3);
        fill(DARK, x, t + (bh >> 1) + 2, 1, 1);
      }
      word(v.breach.text, w >> 1, t + (bh >> 1) + 1, WHITE, { bold: true, size: loud });
    }

    if ((dark || storm) && !calm) {
      // A thin rain, that catches the light; a downpour in a storm.
      g.fillStyle = "rgb(214 200 255 / .26)";
      for (let i = dark ? 0 : 60; i < 60 + 130 * storm; i++) {
        const y = wrap(some(i + 60) * 700 + tick * (2.6 + some(i) * 1.4), ground + 16) - 10,
          x = wrap(some(i + 120) * 1400 - left * 0.8 - y * 0.2, w);
        g.fillRect(x, y, 1, Math.min(7, ground - y));
        const splash = wrap(some(i + 180) * 1400 - left, w);
        if ((((tick >> 2) + i * 5) & 31) < 3 && !holes.some((o) => splash > at(o.x) - 3 && splash < at(o.x + o.w) + 2)) g.fillRect(splash - 1, ground - 1, 3, 1);
      }
    }

    // Pages all over what lies ahead.
    const wall = on(s.x + speed(s.x) * SIGHT);
    if (s.fog && wall < w) {
      const page = known("pages", () => {
        const c = canvasOf(76, 90),
          pen = c.getContext("2d")!;
        const dab = (q: Rgb, x: number, y: number, dw: number, dh: number) => {
          pen.fillStyle = css(q);
          pen.fillRect(x, y, dw, dh);
        };
        dab([92, 74, 132], 0, 0, 76, 90);
        for (let y = 0; y < 87; y++) for (let x = 0; x < 73; x++) dab(mix([250, 240, 252], [206, 188, 226], Math.floor((y / 87) * 5 + bayer(x, y)) / 5), x, y, 1, 1);
        dab([88, 66, 140], 0, 0, 73, 9);
        for (const [i, q] of [RED, AMBER, GREEN].entries()) dab(hex(q), 4 + i * 6, 3, 3, 3);
        dab(hex(PINK), 7, 15, 30, 4);
        for (let i = 0; i < 13; i++) dab(i % 5 === 4 ? [96, 140, 232] : [158, 144, 184], 7, 24 + i * 5, 24 + Math.floor(some(i) * 36), 2);
        return { c, x: 0, y: 0, lights: [] };
      });
      g.save();
      g.beginPath();
      g.rect(wall, 0, w - wall, h);
      g.clip();
      for (let i = Math.floor((left + wall) / 76); i * 76 - left < w; i++) for (let y = -(wrap(i * 37, 90)) - 90; y < h; y += 90) g.drawImage(page.c, i * 76 - left, y);
      g.restore();
      for (let i = 0; i < 12; i++) {
        g.globalAlpha = 0.4 - i * 0.033;
        fill(DARK, wall - 1 - i, 0, 1, h);
      }
      g.globalAlpha = 1;
    }
  };
  return draw;
}
