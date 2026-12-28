/**
 * The backdrop of the 32-bit version, painted once for a size and a theme, then only slid sideways: a city across the
 * water, by day or by night, and the pier the run takes place on. Everything here is in pixels.
 */
import { balls, canvasOf, css, hex, mix, penOf, some, type Pen, type Rgb } from "../pixels.ts";
import { bayer8, letter, quantise, ramp, tone } from "./sprite.ts";

const DAY = {
  sky: [[0, 0x2a8fdc], [0.45, 0x62bdec], [0.8, 0xb9e6ee], [1, 0xfbf1cf]],
  puff: [0x86a6d8, 0xadc8ec, 0xd6e6f7, 0xf1f7fd, 0xffffff, 0xffffff],
  leaf: [0x1d5a4a, 0x2a7a50, 0x46a055, 0x74c260, 0xa9dc74, 0xd2ee94],
  haze: 0xbfe2ea,
  far: [0x8fbcd8, 0x9fc3d6, 0x86b0d2],
  near: [0xe2cfa8, 0xd08f70, 0x9db9bd, 0xece2cc, 0xb497bd, 0xd9ab66],
  panes: [0x6f9fc0, 0xe8f8ff, 0x5d87ae],
  lit: 0.16,
  star: 0xfffbe0,
  sea: [0x5cc4d8, 0x1c86b8, 0x0d4f8a],
  spark: 0xf2fdff,
  wood: 0xcf9560,
  rail: 0x7fa9bb,
};
const NIGHT: typeof DAY = {
  sky: [[0, 0x060820], [0.45, 0x171a52], [0.8, 0x4b2c80], [1, 0xc05a86]],
  puff: [0x17123f, 0x241c58, 0x3a2c76, 0x5a4496, 0x8f6fc0, 0xd0a4dc],
  leaf: [0x0a1230, 0x101d3e, 0x182c4c, 0x23405a, 0x35586a, 0x4c7680],
  haze: 0x5c3478,
  far: [0x2a2560, 0x322868, 0x241f58],
  near: [0x232a5c, 0x36285e, 0x1c3a5e, 0x40305e, 0x2a2350, 0x243058],
  panes: [0x161a40, 0xffd272, 0x7fe0f4],
  lit: 0.42,
  star: 0xfff3d4,
  sea: [0x5a3a86, 0x1c2060, 0x080c30],
  spark: 0xffc0d8,
  wood: 0x766a9c,
  rail: 0x3c3c78,
};

export interface Layer {
  c: HTMLCanvasElement;
  /** Its top row. */ y: number;
  /** Its share of the speed of the course. */ pace: number;
  /** Drifts on its own, in pixels a second. */ drift?: number;
}

/** Clouds and trees, darker along their flat bottom. */
const puffs = (w: number, h: number, list: [number, number, number][], tones: number[]) => balls(w, h, list, tones.map(hex), (x, y, z, px, py) => Math.max(0, tone(x, y, z, px, py) - (h - py < 3 ? 1 : 0)));
const cloud = (x: number, base: number, wide: number, seed: number): [number, number, number][] => {
  const n = Math.max(4, Math.round(wide / 9));
  return Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1),
      arch = Math.sin(Math.PI * u),
      r = wide * (0.07 + 0.13 * arch) * (0.75 + some(seed + i) * 0.55);
    return [x + (u - 0.5) * wide, base - r * 0.35 - arch * some(seed + i + 50) * wide * 0.16, r];
  });
};

/** A row of buildings, seen from three quarters. */
function towers(w: number, tall: number, o: { seed: number; colours: number[]; least: number; wide: [number, number]; fine: boolean; haze: number; look: typeof DAY; words?: string }) {
  const c = canvasOf(w, tall + 26),
    pen = penOf(c),
    { look, seed } = o,
    base = c.height;
  const box = (x: number, y: number, bw: number, bh: number, colour: Rgb) => {
    pen.fillStyle = css(colour);
    pen.fillRect(Math.round(x), Math.round(y), Math.round(bw), Math.round(bh));
  };
  for (let x = 0, i = seed; x < w; i++) {
    const bw = Math.round(Math.min(w - x, o.wide[0] + some(i) * (o.wide[1] - o.wide[0])));
    if (w - x - bw < o.wide[0] * 0.6 && w - x > bw) x = w - bw;
    const bh = Math.round(tall * (o.least + (1 - o.least) * some(i + 7) ** 1.4)),
      top = base - bh,
      side = Math.round(bw * (0.2 + some(i + 3) * 0.14)),
      front = bw - side,
      t = ramp(hex(o.colours[Math.floor(some(i + 5) * o.colours.length)]!)),
      stepped = some(i + 9) > 0.6 && bh > 40;
    const block = (bx: number, by: number, f: number, s: number) => {
      box(bx, by, f, base - by, t[2]!);
      box(bx + f, by, s, base - by, t[1]!);
      box(bx, by, 1, base - by, t[4]!);
      box(bx, by, f, 1, t[5]!);
      box(bx + f, by, s, 1, t[3]!);
      const [gx, gy, pw, ph] = o.fine ? [5, 7, 3, 4] : [3, 4, 1, 2];
      const pane = (px: number, py: number, wide: number, dim: number) => {
        const r = some(px * 1.7 + py * 3.1 + i),
          glass = r < look.lit ? hex(look.panes[r < look.lit * 0.75 ? 1 : 2]!) : mix(hex(look.panes[0]!), t[1]!, 0.35);
        box(px, py, wide, ph, mix(glass, t[0]!, dim));
        if (o.fine) box(px, py + ph, wide, 1, dim ? t[1]! : t[3]!);
      };
      for (let y = by + 4; y < base - 3; y += gy) {
        for (let px = bx + 3; px + pw < bx + f - 1; px += gx) pane(px, y, pw, 0);
        for (let px = bx + f + 2; px + 1 < bx + f + s; px += gx - 1) pane(px, y, Math.max(1, pw - 1), 0.35);
      }
      if (o.fine)
        for (let y = by + 31; y < base; y += 28) {
          box(bx, y, f, 1, t[4]!);
          box(bx, y + 1, f + s, 1, t[1]!);
        }
    };
    if (stepped) {
      block(x + 3, top - 12, Math.max(4, front - 8), side);
      block(x, top + 6, front, side);
    } else block(x, top, front, side);
    // What stands on the roofs.
    const roof = stepped ? top - 12 : top,
      mid = x + front / 2,
      kind = some(i + 13);
    if (kind < 0.3) {
      box(mid, roof - 12, 1, 12, t[1]!);
      box(mid - 2, roof - 7, 5, 1, t[1]!);
      box(mid, roof - 13, 1, 1, [255, 90, 70]);
    } else if (kind < 0.55 && o.fine) {
      // A water tank on its legs.
      const wood = ramp(mix(hex(0xa86a48), t[2]!, 0.35));
      box(mid - 4, roof - 4, 1, 4, t[0]!);
      box(mid + 4, roof - 4, 1, 4, t[0]!);
      for (let k = 0; k < 10; k++) box(mid - 5 + k, roof - 12, 1, 8, wood[[1, 3, 4, 3, 2, 2, 2, 1, 1, 0][k]!]!);
      box(mid - 5, roof - 13, 10, 1, wood[4]!);
      box(mid - 3, roof - 15, 6, 2, wood[2]!);
    } else if (kind < 0.8) {
      box(mid - 5, roof - 3, 6, 3, t[3]!);
      box(mid + 1, roof - 3, 3, 3, t[1]!);
    }
    x += bw;
  }
  // The air thickens towards the water.
  const air = pen.createLinearGradient(0, 26, 0, base),
    [r, g, b] = hex(look.haze);
  air.addColorStop(0, `rgb(${r} ${g} ${b} / ${o.haze * 0.35})`);
  air.addColorStop(1, `rgb(${r} ${g} ${b} / ${o.haze})`);
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = air;
  pen.fillRect(0, 0, w, base);
  pen.globalCompositeOperation = "source-over";
  return quantise(c);
}

/** Boards on the roofs, for whoever looks up: pale, so that none passes for a PR. */
function boards(pen: Pen, w: number, h: number, family: string, dark: boolean) {
  pen.globalAlpha = 0.5;
  for (const [i, [text, c]] of ([["LGTM", 0xff6fae], ["TODO", 0x6fe8ff], ["404", 0xffc24a]] as const).entries()) {
    const word = letter(text, 11, dark ? hex(c) : [255, 255, 255], family),
      x = Math.round(((i + 0.45) * w) / 3),
      y = Math.round(h * (0.42 + some(i + 4) * 0.12)),
      [bw, bh] = [word.c.width + 4, word.c.height - 3];
    pen.fillStyle = dark ? "#0b0c26" : css(mix(hex(c), [30, 22, 84], 0.45));
    pen.fillRect(x, y, bw, bh);
    pen.strokeStyle = css(dark ? hex(c) : mix(hex(c), [255, 255, 255], 0.35));
    pen.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
    for (const k of [6, bw - 8]) {
      pen.fillStyle = "#1c1c3c";
      pen.fillRect(x + k, y + bh, 2, 12);
    }
    pen.drawImage(word.c, x + 2, y - 1);
  }
}

export function makeScenery(w: number, h: number, ground: number, k: number, dark: boolean, family: string) {
  const look = dark ? NIGHT : DAY,
    shore = Math.round(ground - 34 * k), // the row where the water starts
    wide = 1100,
    big = Math.max(0.8, Math.min(1.7, shore / 165)); // taller on an upright phone

  const sky = canvasOf(w, shore),
    pen = penOf(sky),
    light = pen.createLinearGradient(0, 0, 0, shore);
  for (const [at, c] of look.sky) light.addColorStop(at!, css(hex(c!)));
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, shore);
  if (dark)
    for (let i = 0; i < 90; i++) {
      pen.fillStyle = css(mix([120, 130, 210], [255, 255, 255], some(i + 300)));
      pen.fillRect(Math.floor(some(i) * w), Math.floor(some(i + 100) ** 1.5 * shore * 0.8), 1, 1);
      if (i % 15 === 0) pen.fillRect(Math.floor(some(i) * w) - 1, Math.floor(some(i + 100) ** 1.5 * shore * 0.8), 3, 1);
    }
  quantise(sky);
  // The sun or the moon, in a halo of a few steps.
  const [sx, sy, r] = [Math.round(w * 0.74), Math.round(shore * (dark ? 0.3 : 0.34)), Math.round(17 * big)];
  for (let y = 0; y < shore; y++)
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - sx, y - sy) / r;
      if (d > 3.4) continue;
      const mark = dark && (Math.hypot(x - sx + r * 0.3, y - sy - r * 0.2) < r * 0.26 || Math.hypot(x - sx - r * 0.35, y - sy + r * 0.35) < r * 0.18);
      if (d <= 1) pen.fillStyle = mark ? "#d8c4c8" : css(hex(look.star));
      else pen.fillStyle = `rgb(${hex(look.star).join(" ")} / ${Math.floor(((3.4 - d) / 2.4) * 5 + bayer8(x, y) * 0.9) * 0.06})`;
      pen.fillRect(x, y, 1, 1);
    }

  const layers: Layer[] = [];
  const bank = (count: number, size: number, tall: number, bottom: number, pace: number, drift: number, seed: number) => {
    const list = Array.from({ length: count }, (_, i) =>
        cloud(((i + some(seed + i) * 0.5) * wide) / count, tall - some(seed + i * 3) * tall * 0.35, size * (0.6 + some(seed + i * 5) * 0.8), seed + i * 20),
      ).flat(),
      above = Math.ceil(Math.max(0, ...list.map(([, y, r]) => r - y)));
    const c = puffs(wide, tall + above, list.map(([x, y, r]) => [x, y + above, r]), look.puff);
    layers.push({ c, y: Math.round(bottom - c.height), pace, drift });
  };
  if (shore > 260) bank(5, 110, 70, shore * 0.34, 0.07, 5, 40);
  bank(6, 105 * big, 62 * big, shore * 0.62, 0.05, 4, 3);
  bank(11, 80 * big, 40 * big, shore * 0.86, 0.035, 2, 90);
  const row = (c: HTMLCanvasElement, pace: number) => layers.push({ c, y: shore - c.height, pace });
  row(towers(wide, Math.round(118 * big), { seed: 5, colours: look.far, least: 0.3, wide: [16, 34], fine: false, haze: 0.75, look }), 0.1);
  const front = towers(wide, Math.round(80 * big), { seed: 61, colours: look.near, least: 0.32, wide: [28, 58], fine: true, haze: 0.45, look });
  boards(penOf(front), wide, front.height, family, dark);
  row(front, 0.2);
  row(puffs(wide, 15, Array.from({ length: 95 }, (_, i) => [(i * wide) / 95 + some(i) * 9, 12 - some(i + 9) * 4, 5 + some(i + 2) * 5]), look.leaf), 0.26);

  // The water: a tint over the reflection of the city, and its glints, both by the row.
  const deep = h - shore,
    tint = canvasOf(1, deep),
    wash = tint.getContext("2d")!,
    fall = wash.createLinearGradient(0, 0, 0, deep);
  look.sea.forEach((c, i) => fall.addColorStop(i / 2, `rgb(${hex(c).join(" ")} / ${[0.42, 0.66, 0.86][i]})`));
  wash.fillStyle = fall;
  wash.fillRect(0, 0, 1, deep);
  const glints = [0, 1].map((n) => {
    const c = canvasOf(512, deep),
      p = c.getContext("2d")!;
    for (let y = 1; y < deep; y++) {
      const near = y / deep;
      for (let i = 0; i < 9 - near * 5; i++) {
        const s = y * 13 + i * 7 + n * 400;
        if (some(s) < 0.45) continue;
        p.fillStyle = `rgb(${hex(look.spark).join(" ")} / ${0.25 + some(s + 1) * 0.6})`;
        p.fillRect(Math.floor(some(s + 2) * 512), y, 1 + Math.floor(some(s + 3) * (3 + near * 13)), 1);
      }
    }
    return c;
  });

  // The pier, by lengths of 48 units: boards from above, then a beam from the front.
  const wood = ramp(hex(look.wood)),
    deck = canvasOf(48 * k + 1, 30),
    d = penOf(deck);
  const dab = (p: Pen, c: Rgb, x: number, y: number, dw: number, dh: number) => {
    p.fillStyle = css(c);
    p.fillRect(x, y, dw, dh);
  };
  dab(d, wood[3]!, 0, 0, deck.width, 5);
  dab(d, wood[4]!, 0, 0, deck.width, 1);
  dab(d, wood[5]!, 0, 5, deck.width, 2);
  dab(d, wood[2]!, 0, 7, deck.width, 5);
  dab(d, wood[0]!, 0, 12, deck.width, 1);
  dab(d, wood[2]!, 0, 13, deck.width, 9);
  dab(d, wood[3]!, 0, 13, deck.width, 1);
  dab(d, wood[1]!, 0, 19, deck.width, 3);
  dab(d, mix(wood[0]!, [0, 0, 0], 0.35), 0, 22, deck.width, 4);
  for (let i = 0; i < 4; i++) {
    const x = Math.round(i * 12 * k);
    dab(d, wood[1]!, x, 0, 1, 12);
    dab(d, wood[5]!, x + 1, 7, 1, 4);
    dab(d, wood[1]!, x + 3, 8, 1, 1);
    dab(d, wood[1]!, x + 8, 8, 1, 1);
  }
  for (let i = 0; i < 26; i++) dab(d, wood[some(i) > 0.5 ? 1 : 3]!, Math.floor(some(i + 40) * deck.width), 14 + Math.floor(some(i + 80) * 6), 2 + Math.floor(some(i + 60) * 7), 1);
  for (const x of [4, Math.round(26 * k)]) {
    dab(d, wood[0]!, x, 15, 3, 3);
    dab(d, wood[5]!, x, 15, 1, 1);
  }

  const pile = canvasOf(13, 60),
    q = penOf(pile);
  for (let y = 0; y < 60; y++)
    for (let x = 0; x < 13; x++) {
      const n = (x - 6) / 6.5,
        weed = y > 44 + some(x) * 5;
      dab(q, ramp(weed ? mix(hex(look.wood), [40, 110, 90], 0.6) : mix(hex(look.wood), [0, 0, 0], 0.18))[Math.max(0, tone(n, 0, Math.sqrt(1 - n * n), x, y) - (y < 6 ? 1 : 0))]!, x, y, 1, 1);
    }
  for (const y of [18, 21]) {
    dab(q, [214, 190, 140], 0, y, 13, 2);
    dab(q, [120, 92, 70], 0, y + 2, 13, 1);
  }

  const bar = ramp(hex(look.rail)),
    rail = canvasOf(32 * k + 1, 19),
    f = penOf(rail);
  for (const y of [1, 9]) {
    dab(f, bar[4]!, 0, y, rail.width, 1);
    dab(f, bar[2]!, 0, y + 1, rail.width, 1);
    dab(f, bar[1]!, 0, y + 2, rail.width, 1);
  }
  dab(f, bar[4]!, 0, 0, 1, 19);
  dab(f, bar[2]!, 1, 0, 2, 19);
  dab(f, bar[0]!, 3, 0, 1, 19);

  const lamp = canvasOf(17, 96),
    l = penOf(lamp);
  dab(l, bar[3]!, 7, 14, 1, 82);
  dab(l, bar[1]!, 8, 14, 2, 82);
  dab(l, bar[2]!, 5, 86, 7, 10);
  dab(l, bar[0]!, 10, 86, 2, 10);
  dab(l, bar[4]!, 5, 86, 6, 1);
  dab(l, bar[1]!, 4, 13, 9, 2);
  dab(l, bar[0]!, 6, 0, 5, 2);
  for (let y = 0; y < 11; y++)
    for (let x = 0; x < 11; x++) {
      const [a, b] = [(x - 5) / 5.4, (y - 5) / 5.4],
        z = 1 - a * a - b * b;
      if (z > 0) dab(l, ramp(dark ? [255, 208, 110] : [224, 236, 236])[Math.max(dark ? 2 : 1, tone(a, b, Math.sqrt(z), x, y))]!, x + 3, y + 2, 1, 1);
    }

  return { look, shore, wide, sky, layers, tint, glints, deck, pile, rail, lamp };
}
export type Scenery = ReturnType<typeof makeScenery>;
