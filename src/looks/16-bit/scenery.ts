/**
 * The backdrop of the 16-bit version, painted once for a size and a theme, then only slid sideways: Silicon Valley, its
 * mountains, its water, its striped hills and the chips that grow on them. Everything here is in pixels.
 */
import { balls, canvasOf, hex, mix, penOf, some, type Pen, type Rgb } from "../pixels.ts";
import { ink, letter, outlined, ramp, snap, tone } from "./sprite.ts";

const DAY = {
  sky: [0x0049db, 0x006dff, 0x2492ff, 0x49b6ff, 0x92dbff, 0xdbffff],
  puff: [0x6db6ff, 0xb6dbff, 0xffffff, 0xffffff],
  far: [0x6d92db, 0x92b6ff, 0xffffff, 0xb6dbff],
  near: [0x4949b6, 0x6d6ddb, 0xdbdbff, 0x9292db],
  sea: [0x0092db, 0x006ddb, 0x0049b6],
  spark: [0xffffff, 0x92dbff],
  hill: [0x006d49, 0x249249, 0x49b649, 0xb6ff49],
  fall: [0xffffff, 0x92dbff, 0x4992ff],
  trunk: 0xb66d49,
  leaf: 0x24b649,
  chip: 0x494992,
  soil: [0xdb9249, 0x924924],
  grass: [0x006d24, 0x24b624, 0x92ff24, 0xdbff6d],
  star: 0xffff92,
};
const NIGHT: typeof DAY = {
  sky: [0x000024, 0x000049, 0x24006d, 0x490092, 0x9224b6, 0xff6d92],
  puff: [0x24006d, 0x490092, 0x9249b6, 0xdb92db],
  far: [0x240049, 0x49006d, 0xb66ddb, 0x6d2492],
  near: [0x000049, 0x24246d, 0x6d6ddb, 0x494992],
  sea: [0x490092, 0x24006d, 0x000049],
  spark: [0xffb6db, 0x9249db],
  hill: [0x002449, 0x00496d, 0x006d6d, 0x24db92],
  fall: [0xb6ffff, 0x49b6db, 0x246db6],
  trunk: 0x6d4992,
  leaf: 0x009292,
  chip: 0x24246d,
  soil: [0x6d4992, 0x490049],
  grass: [0x004949, 0x009292, 0x24db92, 0xb6ffb6],
  star: 0xffffdb,
};
type Look = typeof DAY;

export interface Layer {
  c: HTMLCanvasElement;
  /** Its top row. */ y: number;
  /** Its share of the speed of the course. */ pace: number;
  /** Drifts on its own, in pixels a second. */ drift?: number;
}
const dab = (p: Pen, c: number | Rgb, x: number, y: number, w: number, h: number) => {
  p.fillStyle = ink(typeof c === "number" ? hex(c) : c);
  p.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

const cloud = (x: number, base: number, wide: number, seed: number): [number, number, number][] => {
  const n = Math.max(4, Math.round(wide / 8));
  return Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1),
      arch = Math.sin(Math.PI * u),
      r = wide * (0.06 + 0.12 * arch) * (0.8 + some(seed + i) * 0.5);
    return [x + (u - 0.5) * wide, base - r * 0.3 - arch * some(seed + i + 50) * wide * 0.1, r];
  });
};

/** A range of mountains: a lit side, a side in the shade, a jagged edge between them, and snow. */
function peaks(w: number, h: number, seed: number, count: number, [shade, lit, snow, cold]: number[]) {
  const c = canvasOf(w, h),
    p = penOf(c);
  const list = Array.from({ length: count }, (_, i) => ({ x: ((i + some(seed + i) * 0.7) * w) / count, tall: Math.round(h * (0.45 + 0.55 * some(seed + i + 30))), seed: seed + i * 9 }));
  for (const { x, tall, seed: s } of list.sort((a, b) => b.tall - a.tall))
    for (let y = 0; y < tall; y++) {
      const reach = y * 0.95 + 1,
        edge = (some(s + (y >> 2)) - 0.5) * Math.min(y, 16) + y * 0.12;
      for (let dx = -Math.floor(reach); dx <= reach; dx++) {
        const white = y < tall * 0.3 + (some(s + ((dx + 90) >> 2)) - 0.5) * 9,
          sunny = dx < edge;
        dab(p, white ? (sunny ? snow! : cold!) : sunny ? lit! : shade!, (((x + dx) % w) + w) % w, h - tall + y, 1, 1);
      }
    }
  return c;
}

/** Rolling hills, striped like beach balls. */
function hills(w: number, h: number, look: Look) {
  const c = canvasOf(w, h),
    p = penOf(c),
    list = Array.from({ length: 13 }, (_, i) => ({ x: ((i + some(i + 7) * 0.5) * w) / 13, rx: 46 + some(i + 3) * 40, ry: h * (0.5 + some(i + 20) * 0.5) }));
  for (const { x, rx, ry } of list.sort((a, b) => b.ry - a.ry))
    for (let dx = -Math.floor(rx); dx < rx; dx++) {
      const top = Math.round(ry * (1 - Math.sqrt(1 - (dx / rx) ** 2)));
      for (let y = top; y < ry; y++) {
        const wide = Math.sqrt(1 - (1 - y / ry) ** 2) || 1,
          u = Math.asin(Math.max(-1, Math.min(1, dx / rx / wide))) / Math.PI + 0.5,
          band = Math.floor(u * 9) & 1;
        dab(p, look.hill[y - top < 2 ? 3 : u > 0.8 ? 0 : band ? 1 : 2]!, (((x + dx) % w) + w) % w, h - ry + y, 1, 1);
      }
    }
  return c;
}

function palm(p: Pen, x: number, base: number, tall: number, look: Look, bend: number) {
  const bark = ramp(mix(hex(look.trunk), hex(look.sky[3]!), 0.35)),
    green = ramp(mix(hex(look.leaf), hex(look.sky[3]!), 0.3)),
    lean = (i: number) => x + Math.sin((i / tall) * 1.5) * bend;
  for (let i = 0; i < tall; i++) {
    const wide = i < 4 ? 6 : 4,
      left = Math.round(lean(i) - wide / 2);
    dab(p, bark[i % 5 === 0 ? 0 : 1]!, left, base - i, wide, 1);
    if (i % 5) dab(p, bark[2]!, left, base - i, 1, 1);
    dab(p, bark[0]!, left + wide - 1, base - i, 1, 1);
  }
  const [cx, cy, long] = [lean(tall), base - tall, 19];
  for (const a of [-3.5, 0.36, -2.95, -0.2, -2.45, -0.7, -1.95, -1.2])
    for (let i = 0; i <= long * 2; i++) {
      const t = i / (long * 2),
        [lx, ly] = [cx + Math.cos(a) * long * t, cy + Math.sin(a) * long * t + t * t * 17],
        thick = Math.max(1, Math.round(3.6 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.18)))) - ((i >> 1) & 1);
      dab(p, green[1]!, lx, ly, 1, thick + 1);
      dab(p, green[2]!, lx, ly, 1, 1);
      dab(p, green[0]!, lx, ly + thick, 1, 1);
    }
  for (const d of [-2, 1]) dab(p, bark[0]!, cx + d, cy + 2, 3, 3);
}
/** A chip, standing on a hill like a stone. */
function chip(p: Pen, x: number, base: number, tall: number, look: Look, text: string) {
  const body = ramp(mix(hex(look.chip), hex(look.hill[1]!), 0.3)),
    wide = 28;
  for (let y = base - tall + 4; y < base - 3; y += 5)
    for (const side of [x - 3, x + wide]) {
      dab(p, mix(hex(look.chip), [255, 255, 255], 0.5), side, y, 3, 2);
    }
  dab(p, body[1]!, x, base - tall, wide, tall);
  dab(p, body[2]!, x, base - tall, wide, 1);
  dab(p, body[2]!, x, base - tall, 1, tall);
  dab(p, body[0]!, x + wide - 3, base - tall + 1, 3, tall - 1);
  dab(p, body[0]!, x + 11, base - tall, 6, 2);
  const word = letter(text, mix(hex(look.chip), [255, 255, 255], 0.45), { bold: true });
  p.drawImage(word.c, x + (wide >> 1) - word.x - 1, base - tall + 6);
  for (const [i, c] of [0x49ff92, 0xffb624, 0xff4949].entries()) dab(p, mix(hex(c), hex(look.chip), 0.25), x + 5 + i * 6, base - tall + 19, 3, 2);
}

export function makeScenery(w: number, h: number, ground: number, dark: boolean) {
  const look = dark ? NIGHT : DAY,
    wide = 768,
    big = Math.max(0.8, Math.min(1.9, ground / 138)), // taller on an upright phone
    shore = ground - Math.round(46 * big), // where the water starts
    bank = ground - Math.round(24 * big); // where the hills do

  // Flat bands, a few rows of one in the other: the sky changed colour while the beam went down.
  const sky = canvasOf(w, shore),
    pen = penOf(sky),
    band = shore / look.sky.length;
  for (let y = 0; y < shore; y++) {
    const at = y / band,
      i = Math.floor(at),
      late = Math.round((1 - (at - i)) * band);
    dab(pen, look.sky[Math.min(look.sky.length - 1, i + (late === 2 || late === 4 || late === 7 ? 1 : 0))]!, 0, y, w, 1);
  }
  const [sx, sy, r] = [Math.round(w * 0.76), Math.round(shore * 0.3), Math.round(11 * big)];
  if (dark)
    for (let i = 0; i < 60; i++) {
      const [x, y] = [Math.floor(some(i) * w), Math.floor(some(i + 100) ** 1.5 * shore * 0.85)];
      dab(pen, [0xffffff, 0x9292ff, 0xffb6ff][i % 3]!, x, y, 1, 1);
      if (i % 12 === 0) {
        dab(pen, 0x9292ff, x - 1, y, 3, 1);
        dab(pen, 0x9292ff, x, y - 1, 1, 3);
        dab(pen, 0xffffff, x, y, 1, 1);
      }
    }
  for (let y = -r - 4; y <= r + 4; y++)
    for (let x = -r - 4; x <= r + 4; x++) {
      const d = Math.hypot(x, y);
      if (d < r) dab(pen, dark && (Math.hypot(x + 3, y - 2) < 2.6 || Math.hypot(x - 4, y + 4) < 2 || Math.hypot(x - 3, y - 5) < 1.5) ? 0xdbb6b6 : d < r - 2 || (x + y) & 1 ? 0xffffdb : look.star, sx + x, sy + y, 1, 1);
      else if (!dark && d < r + 4 && (x + y) & 1) dab(pen, look.star, sx + x, sy + y, 1, 1);
    }

  const layers: Layer[] = [];
  const clouds = (count: number, size: number, base: number, pace: number, drift: number, seed: number) => {
    const tall = Math.round(size * 0.55),
      c = balls(wide, tall, Array.from({ length: count }, (_, i) => cloud(((i + some(seed + i) * 0.5) * wide) / count, tall, size * (0.55 + some(seed + i * 5) * 0.45), seed + i * 20)).flat(), look.puff.map((n) => snap(hex(n))), (x, y, z, px, py) => (tall - py < 3 ? 0 : tone(x, y, z, px, py)));
    layers.push({ c, y: Math.round(base - tall), pace, drift });
  };
  if (ground > 220) clouds(5, 90, shore * 0.3, 0.1, 9, 40);
  clouds(5, 78 * big, shore * 0.5, 0.07, 6, 3);
  clouds(9, 46 * big, shore * 0.72, 0.045, 3, 90);
  const range = (tall: number, pace: number, seed: number, count: number, colours: number[]) => layers.push({ c: peaks(wide, Math.round(tall * big), seed, count, colours), y: shore - Math.round(tall * big), pace });
  range(48, 0.08, 5, 13, look.far);
  range(30, 0.13, 61, 17, look.near);

  // The water: rows that slide faster as they come closer, in glints of two frames.
  const deep = ground - shore,
    water = [0, 1].map((n) => {
      const c = canvasOf(256, deep),
        p = penOf(c);
      for (let y = 0; y < deep; y++) {
        dab(p, look.sea[Math.min(2, Math.floor((y / (bank - shore)) * 3))]!, 0, y, 256, 1);
        for (let i = 0; i < 9; i++) {
          const s = y * 13 + i * 7 + n * 400;
          if (some(s) > 0.6) dab(p, look.spark[some(s + 1) > 0.5 ? 0 : 1]!, some(s + 2) * 256, y, 2 + some(s + 3) * (2 + y * 0.5), 1);
        }
      }
      return c;
    });

  const rise = Math.round(30 * big),
    land = canvasOf(wide, ground - bank + rise),
    turf = hills(wide, ground - bank + Math.round(12 * big), look),
    l = penOf(land);
  for (const [i, text] of ["GPU", "LLM", "RAM"].entries()) chip(l, 40 + i * 256, land.height, land.height - Math.round(some(i + 2) * 8), look, text);
  l.drawImage(turf, 0, land.height - turf.height);
  const front: Layer[] = [{ c: land, y: ground - land.height, pace: 0.3 }];
  const grove = canvasOf(wide, Math.round(94 * big)),
    p = penOf(grove);
  for (let i = 0; i < 6; i++) palm(p, 50 + i * 126 + some(i) * 40, grove.height - 1, Math.round((48 + some(i + 4) * 22) * big), look, some(i + 9) > 0.5 ? 9 : -9);
  front.push({ c: outlined(grove, hex(dark ? 0x24246d : 0x496d92)), y: ground - grove.height, pace: 0.55 });

  /** A waterfall, four rows that repeat. */
  const fall = canvasOf(12, 64),
    f = penOf(fall);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 12; x++) dab(f, look.fall[(y + x * 5) % 8 < 2 ? 0 : [1, 2, 1, 1, 2, 1, 2, 1, 1, 2, 1, 1][x]!]!, x, y, 1, 1);

  // The soil, in tiles of 16, etched like a circuit; under a fringe of grass.
  const under = h - ground,
    soil = canvasOf(32, under),
    s = penOf(soil);
  for (let ty = 0; ty * 16 < under; ty++)
    for (const tx of [0, 1]) {
      const t = ramp(mix(hex(look.soil[(tx + ty) & 1]!), [0, 0, 0], Math.min(0.5, (ty >> 1) * 0.16))),
        [x, y] = [tx * 16, ty * 16];
      dab(s, t[1]!, x, y, 16, 16);
      dab(s, t[2]!, x, y, 16, 1);
      dab(s, t[2]!, x, y, 1, 16);
      dab(s, t[0]!, x, y + 15, 16, 1);
      dab(s, t[0]!, x + 15, y, 1, 16);
      if ((tx + ty) & 1) {
        dab(s, t[2]!, x + 4, y + 5, 5, 1);
        dab(s, t[2]!, x + 8, y + 5, 1, 6);
        dab(s, t[2]!, x + 3, y + 4, 2, 3);
        dab(s, t[2]!, x + 7, y + 10, 3, 2);
      } else {
        dab(s, t[0]!, x + 4, y + 4, 2, 2);
        dab(s, t[0]!, x + 10, y + 9, 2, 2);
        dab(s, t[2]!, x + 11, y + 4, 1, 1);
        dab(s, t[2]!, x + 5, y + 10, 1, 1);
      }
    }
  const grass = canvasOf(32, 13),
    q = penOf(grass);
  for (let x = 0; x < 32; x++) {
    const blade = 7 + Math.round(3.4 * Math.abs(Math.sin(((x + 2) * Math.PI) / 8)) + some(x) * 1.2);
    dab(q, 0x002424, x, 0, 1, blade + 1);
    dab(q, look.grass[0]!, x, 0, 1, blade);
    dab(q, look.grass[1]!, x, 0, 1, Math.max(4, blade - 2 - (x & 1)));
    dab(q, look.grass[2]!, x, 0, 1, some(x + 50) > 0.6 ? 3 : 2);
    dab(q, look.grass[3]!, x, 0, 1, 1);
  }
  // A flower, in the two poses of a breeze.
  const flowers = [0, 1].map((n) => {
    const c = canvasOf(9, 11),
      p = penOf(c);
    dab(p, look.grass[1]!, 4, 5, 1, 6);
    dab(p, look.grass[2]!, 2, 8, 2, 1);
    dab(p, look.grass[2]!, 5, 7, 2, 1);
    for (const [x, y] of [[-2, 0], [2, 0], [0, -2], [0, 2]] as const) dab(p, dark ? 0xb692ff : 0xffffff, 3 + n + x, 2 + y, 2, 2);
    dab(p, 0xffdb24, 3 + n, 2, 2, 2);
    return outlined(c, [0, 60, 50]);
  });

  return { look, wide, shore, bank, sky, layers, water, front, fall, soil, grass, flowers };
}
export type Scenery = ReturnType<typeof makeScenery>;
