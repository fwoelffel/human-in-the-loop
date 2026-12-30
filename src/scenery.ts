/**
 * The city, painted once for a size and a theme, then only slid sideways: a glowing sky, towers in a
 * warm haze, a hologram between them, a lively street, and the walkway the game is played on. A pink dusk in light, a
 * violet night in dark. Everything is mixed towards the haze, so that what is played stands out.
 */
import { typeset } from "./font.ts";
import { canvasOf, css, hex, mix, some, type Rgb, type Sprite } from "./pixels.ts";
import { bayer, tone } from "./kit.ts";

const DUSK = {
  sky: [0x4c4a9c, 0x7a5cb4, 0xc070b4, 0xf48c9c, 0xffb890, 0xffdca8],
  sun: 0xfff2d0,
  cloud: [0x9464ac, 0xc878ac, 0xf09ca4, 0xffc8a8, 0xffe4c4],
  haze: 0xf0a0a4,
  far: 0x8070b4,
  mid: 0x545c9c,
  near: 0x4e4080,
  off: 0x3c3268, // a window with nobody behind
  wet: 0x6a5490,
  slab: 0x6c608c,
  under: 0x3c3464,
  shine: 0.6, // how much the lights show
};
const NIGHT: typeof DUSK = {
  sky: [0x100e38, 0x1e1858, 0x3c2478, 0x702c88, 0xb03c88, 0xe86888],
  sun: 0xffe4dc,
  cloud: [0x2c1e60, 0x4c2a78, 0x7c3888, 0xb04c90, 0xd87098],
  haze: 0x8a3a88,
  far: 0x3c3c8c,
  mid: 0x243870,
  near: 0x2c2458,
  off: 0x1a1740,
  wet: 0x241e50,
  slab: 0x46406e,
  under: 0x211c44,
  shine: 1,
};
const NEON = [0xff4ca8, 0x38dcec, 0xffb040, 0xb478ff, 0xff6450],
  LAMPS = [0xffd890, 0xffb870, 0xff9ca0, 0x90e0f0];
const SIGNS = ["RAMEN", "SUDO", "HOTEL", "BYTE", "24/7", "NOODLE", "ROOT", "BAR", "PIXEL", "CAFE", "LOOP"];
export interface Layer {
  c: HTMLCanvasElement;
  /** Its top row. */ y: number;
  /** Its share of the speed of the course. */ pace: number;
  /** Drifts on its own, in pixels a second. */ drift?: number;
}
export const WIDE = 960; // the width of the strips that repeat

/** A strip that repeats: what leaves on one side comes back on the other. */
function strip(tall: number, shine: number, width = WIDE) {
  const c = canvasOf(width, tall),
    pen = c.getContext("2d")!;
  const put = (style: string, x: number, y: number, w: number, h: number) => {
    pen.fillStyle = style;
    const px = ((Math.round(x) % width) + width) % width;
    for (const at of px + w > width ? [px, px - width] : [px]) pen.fillRect(at, Math.round(y), Math.round(w), Math.round(h));
  };
  const dab = (colour: Rgb, x: number, y: number, w = 1, h = 1) => put(css(colour), x, y, w, h);
  const light = new Float32Array(width * c.height * 3);
  /** Light around a box: gathered here, added to the picture by `done`. */
  const halo = (colour: number, x: number, y: number, w: number, h: number, reach: number, k = 1) => {
    const rgb = hex(colour);
    for (let py = Math.max(0, Math.floor(y - reach)); py < Math.min(c.height, y + h + reach); py++)
      for (let px = Math.floor(x - reach); px < x + w + reach; px++) {
        const [dx, dy] = [Math.max(x - px, px - x - w + 1, 0), Math.max(y - py, py - y - h + 1, 0)],
          far = 1 - Math.hypot(dx, dy) / reach;
        if (far <= 0) continue;
        const much = (dx || dy ? far * far * 0.62 : 0.2) * k * shine,
          at = (py * width + (((px % width) + width) % width)) * 3;
        for (let n = 0; n < 3; n++) light[at + n]! += rgb[n]! * much;
      }
  };
  /** Adds the lights: twelve steps, with dots from one to the next. Outside the walls, they show as a glow in the air. */
  const done = () => {
    const image = pen.getImageData(0, 0, width, c.height),
      { data } = image;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < width; x++) {
        const [i, at] = [(y * width + x) * 4, (y * width + x) * 3],
          most = Math.max(light[at]!, light[at + 1]!, light[at + 2]!);
        if (most < 4) continue;
        const step = Math.floor((Math.min(255, most) / 255) * 12 + bayer(x, y)) / 12,
          k = (step * 255) / most;
        if (!step) continue;
        if (data[i + 3]) for (let n = 0; n < 3; n++) data[i + n] = Math.min(255, data[i + n]! + light[at + n]! * k * (1 - data[i + n]! / 400));
        else data.set([...[0, 1, 2].map((n) => Math.min(255, (light[at + n]! / most) * 255)), step * 230], i);
      }
    pen.putImageData(image, 0, 0);
    return c;
  };
  const word = (text: string, x: number, y: number, c: Rgb, down = false) => {
    let at = 0;
    for (const letter of text) {
      const columns = typeset(letter);
      columns.forEach((dots, i) => {
        for (let n = 0; n < 8; n++) if ((dots >> n) & 1) dab(c, x + i + (down ? (5 - columns.length) >> 1 : at), y + n + (down ? at : 0));
      });
      at += down ? 8 : columns.length + 1;
    }
  };
  return { c, dab, halo, word, done };
}
type Strip = ReturnType<typeof strip>;

export function makeScenery(w: number, h: number, ground: number, dark: boolean) {
  const look = dark ? NIGHT : DUSK,
    haze = hex(look.haze),
    layers: Layer[] = [],
    horizon = ground - Math.round(Math.min(52, ground * 0.2)), // where the street meets the houses
    big = Math.max(0.7, Math.min(2.6, horizon / 200)); // taller on an upright phone

  // The sky, in dots.
  const sky = canvasOf(w, ground);
  {
    const pen = sky.getContext("2d")!,
      image = pen.createImageData(sky.width, sky.height),
      steps = Array.from({ length: 24 }, (_, i) => {
        const at = (i / 23) * (look.sky.length - 1.001);
        return mix(hex(look.sky[Math.floor(at)]!), hex(look.sky[Math.floor(at) + 1]!), at % 1);
      }),
      [mx, my, r] = [Math.round(w * 0.7), Math.round(horizon * (dark ? 0.24 : 0.3)), Math.round((dark ? 30 : 40) * Math.min(1.4, big))],
      sun = hex(look.sun);
    for (let y = 0; y < sky.height; y++)
      for (let x = 0; x < sky.width; x++) {
        const dot = bayer(x, y),
          far = Math.hypot(x - mx, y - my);
        let c = steps[Math.min(23, Math.floor(Math.min(1, y / horizon) * 22.5 + dot))]!;
        if (far < r) {
          // The moon has seas; the sun sinks behind bars of haze.
          const sea = dark && Math.sin(x / 7 + 1) * Math.cos(y / 6) + Math.sin((x + y) / 11) > 0.75 + dot * 0.3,
            bar = !dark && y > my && (y - my) % 9 < 1 + ((y - my) / r) * 6;
          if (!bar) c = mix(sun, dark ? [232, 120, 176] : [255, 150, 130], Math.min(0.75, Math.floor((((y - my) / r) * 0.5 + 0.5) * 4 + dot) / 6 + (sea ? 0.22 : 0)));
        } else if (far < r * 3.2) c = mix(c, sun, (Math.floor((1 - (far - r) / (r * 2.2)) ** 2 * 6 + dot) / 6) * (dark ? 0.2 : 0.36));
        image.data.set([...c, 255], (y * sky.width + x) * 4);
      }
    if (dark)
      for (let i = 0; i < 90; i++) {
        const [x, y] = [Math.floor(some(i) * w), Math.floor(some(i + 90) ** 1.5 * horizon * 0.6)];
        if (Math.hypot(x - mx, y - my) > r + 3) image.data.set([...mix(steps[4]!, [255, 236, 250], 0.3 + some(i + 300) * 0.6), 255], (y * sky.width + x) * 4);
      }
    pen.putImageData(image, 0, 0);
  }
  // Clouds, lit from below by the city: flat tones and clean edges, as on a cel.
  const bank = (y: number, tall: number, much: number, pace: number, drift: number, seed: number, cloud = look.cloud, below = dark): Layer => {
    const c = canvasOf(WIDE, tall),
      pen = c.getContext("2d")!,
      image = pen.createImageData(WIDE, c.height),
      tones = cloud.map(hex),
      // Waves that meet at both ends of the strip.
      wave = (x: number, y: number) => [2, 3, 5, 9, 14, 23].reduce((sum, n, i) => sum + Math.sin((x / WIDE) * n * Math.PI * 2 + some(seed + i) * 7 + y * (0.05 + i * 0.035)) / (i * 0.7 + 1.4), 0);
    for (let py = 0; py < c.height; py++)
      for (let x = 0; x < WIDE; x++) {
        const t = py / c.height,
          flat = Math.sin(t * Math.PI) ** 0.7,
          thick = wave(x, py) * 0.5 + much + flat - 1;
        if (thick < 0) continue;
        // The edge is lit: from below at night, from the sun at dusk.
        const lit = 1 - Math.min(1, thick * 1.5),
          one = Math.floor(Math.min(0.999, lit * 0.62 + (below ? t : 1 - t) * 0.42) * 5);
        image.data.set([...tones[Math.max(0, one)]!, 255], (py * WIDE + x) * 4);
      }
    pen.putImageData(image, 0, 0);
    return { c, y: Math.round(y - tall / 2), pace, drift };
  };
  layers.push(bank(horizon * 0.2, 30 * big, 0.02, 0.012, 1.4, 40), bank(horizon * 0.46, 58 * big, 0.2, 0.02, 0.8, 7));
  const towers = layers.length;

  // The sky of a breach: embers at the horizon, under a ceiling of clouds.
  const storm = { sky: canvasOf(w, horizon), clouds: bank(horizon * 0.08, horizon * 0.86, 0.75, 0.03, 26, 21, [0x140a1e, 0x24102a, 0x3e1630, 0x6c2030, 0xa83c34], true) };
  {
    const pen = storm.sky.getContext("2d")!,
      image = pen.createImageData(storm.sky.width, storm.sky.height),
      steps = [0x1c0c24, 0x34102c, 0x5c1830, 0x942830, 0xd04c30, 0xf88440].map(hex);
    for (let y = 0; y < storm.sky.height; y++)
      for (let x = 0; x < storm.sky.width; x++) {
        const at = Math.floor((y / horizon) * 20 + bayer(x, y)) / 4;
        image.data.set([...mix(steps[Math.min(5, Math.floor(at))]!, steps[Math.min(5, Math.floor(at) + 1)]!, at % 1), 255], (y * storm.sky.width + x) * 4);
      }
    pen.putImageData(image, 0, 0);
  }

  /** Rows of windows, some whole floors lit. */
  const windows = (s: Strip, x: number, y: number, wide: number, tall: number, stone: Rgb, fog: number, seed: number, [gx, gy, ww, wh]: [number, number, number, number], share: number) => {
    const lamp = hex(LAMPS[Math.floor(some(seed) * 4)]!);
    for (let j = 0; j + wh <= tall; j += gy) {
      const floor = some(seed + j * 3.1) > 0.88;
      for (let i = 0; i + ww <= wide; i += gx) {
        const on = floor || some(seed + i * 7.3 + j * 13.7) < share;
        s.dab(on ? mix(tone(lamp, some(seed + i + j) * 0.5 - 0.35), stone, 0.12 + fog * 0.55) : mix(hex(look.off), stone, 0.35 + fog * 0.5), x + i, y + j, ww, wh);
      }
    }
  };
  /** A tower far away: a face, a side in the shade, windows, a crown of light. */
  const tower = (s: Strip, tall: number, x: number, wide: number, high: number, stone: Rgb, fog: number, seed: number) => {
    const top = tall - high,
      side = Math.round(wide * 0.26),
      face = wide - side,
      step = some(seed + 3) > 0.5 ? Math.round(high * 0.18) : 0,
      inset = Math.round(wide * 0.16);
    for (let y = 0; y < high; y++) {
      const slim = y < step ? inset : 0,
        f = Math.min(0.94, fog * (0.45 + 0.75 * ((top + y) / tall))),
        paint = (t: number, px: number, long: number) => s.dab(mix(tone(stone, t), haze, f), px, top + y, long);
      paint(0.12, x + slim, face - slim);
      paint(-0.28, x + face, side - slim);
      paint(0.4, x + slim, 1);
      if (y === 0 || y === step) paint(0.5, x + slim, wide - slim * 2);
    }
    windows(s, x + 3, top + step + 4, face - 4, high - step - 6, stone, fog, seed + 5, [3, 4, 2, 2], dark ? 0.42 : 0.3);
    if (step > 9) windows(s, x + inset + 2, top + 3, face - inset - 4, step - 5, stone, fog, seed + 6, [3, 4, 1, 2], 0.4);
    const neon = NEON[Math.floor(some(seed + 12) * 5)]!,
      kind = some(seed + 21),
      lit = mix(tone(hex(neon), 0.35), haze, fog * 0.5);
    if (kind > 0.62) {
      // A line of light down its edge.
      s.dab(lit, x + face - 1, top + step, 1, high * 0.7);
      s.halo(neon, x + face - 1, top + step, 1, high * 0.7, 5, 1 - fog);
    } else if (kind > 0.3) {
      const mast = x + Math.round(wide * 0.45),
        long = 8 + Math.round(some(seed + 22) * 16);
      s.dab(mix(tone(stone, -0.2), haze, fog * 0.6), mast, top - long, 1, long);
      s.dab([255, 96, 120], mast, top - long);
      s.halo(0xff4060, mast, top - long, 1, 1, 6);
    }
    if (some(seed + 30) > 0.72 && wide > 26) {
      // A screen as high as five floors.
      const [sw, sh, sy] = [face - 8, Math.min(high * 0.3, 40), top + step + 8];
      s.halo(neon, x + 4, sy, sw, sh, 10, 1 - fog * 0.7);
      for (let y = 0; y < sh; y++) s.dab(mix(tone(hex(neon), 0.3 - (y / sh) * 0.7 + (y % 3 ? 0 : 0.2)), haze, fog * 0.5), x + 4, sy + y, sw);
      for (let i = 0; i < 4; i++) s.dab(mix([255, 255, 255], haze, fog * 0.6), x + 6, sy + 4 + i * 6, sw * (0.3 + some(seed + i) * 0.5), 2);
    }
  };
  const skyline = (tall: number, count: number, pace: number, stone: number, fog: number, seed: number, thin: number, thick: number) => {
    const s = strip(tall, look.shine);
    const list = Array.from({ length: count }, (_, i) => ({ x: ((i + some(seed + i) * 0.5) * WIDE) / count, wide: Math.round(thin + some(seed + i + 40) * thick), high: Math.round((tall - 26) * (0.46 + some(seed + i + 80) * 0.54)), seed: seed + i * 17 }));
    for (const one of list.sort((a, b) => b.high - a.high)) tower(s, tall, Math.round(one.x), one.wide, one.high, hex(stone), fog, one.seed);
    layers.push({ c: s.done(), y: horizon - tall, pace });
  };
  /** Cars in the air, in single file, with the light they leave behind. */
  const traffic = (y: number, count: number, pace: number, drift: number, seed: number) => {
    const { done, dab, halo } = strip(24, look.shine),
      way = drift > 0 ? -1 : 1; // which way they go
    for (let i = 0; i < count; i++) {
      const [x, py] = [((i + some(seed + i) * 0.7) * WIDE) / count, 8 + Math.floor(some(seed + i + 20) * 8)];
      for (let n = 0; n < 22; n += 2) dab(mix([255, 90, 120], haze, n / 26), x - way * (6 + n), py + 1, 2, 1);
      halo(0xff4060, x - way * 9, py + 1, 6, 1, 4);
      halo(0xfff0b0, x + way * 6, py + 1, 2, 1, 6);
      dab(mix(hex(look.mid), [20, 14, 50], 0.4), x - 5, py, 11, 3);
      dab(mix(hex(look.mid), [190, 220, 255], 0.5), x - 2, py - 2, 5, 2);
      dab(mix(hex(look.near), [255, 255, 255], 0.3), x - 5, py, 11, 1);
      dab([255, 90, 110], x - way * 5, py + 1);
      dab([255, 250, 214], x + way * 5, py + 1);
    }
    layers.push({ c: done(), y: Math.round(y), pace, drift });
  };
  skyline(Math.round(horizon * 0.86), 19, 0.05, look.far, 0.66, 11, 28, 36);
  traffic(horizon * 0.24, 5, 0.07, 26, 5);
  skyline(Math.round(horizon * 0.76), 13, 0.12, look.mid, 0.36, 230, 42, 40);
  const ghosts = layers.length; // the hologram swims here
  traffic(horizon * 0.44, 4, 0.17, -40, 60);

  // The street: glass towers and old houses side by side, pipes, signs, and shops with people in them.
  const tall = Math.round(Math.min(horizon * 0.86, 420)),
    street = strip(tall, look.shine),
    { dab, halo, word } = street,
    signs: { x: number; y: number; w: number; h: number }[] = [],
    hung: (() => void)[] = [], // the signs go up last, over the cables
    stone = hex(look.near),
    fogged = (c: Rgb, y: number) => mix(c, haze, 0.06 + 0.2 * (y / tall)),
    SHOP = 30,
    lots = [0, 78, 146, 236, 304, 432, 512, 578, 668, 736, 864].map((x, i) => {
      const wide = [72, 62, 84, 60, 74, 74, 60, 84, 62, 72, 80][i]!;
      return { i, x, wide, high: Math.round((tall - 24) * [0.62, 1, 0.66, 0.8, 0.56, 0.7, 0.96, 0.54, 0.74, 0.5, 0.88][i]!) };
    });
  const sign = (text: string, x: number, y: number, c: number, down: boolean) => {
    const [sw, sh] = down ? [13, text.length * 8 + 6] : [typeset(text).length + 9, 15],
      ink = tone(hex(c), 0.42);
    halo(c, x, y, sw, sh, 22, 1.1);
    dab([26, 16, 52], x, y, sw, sh);
    for (const [dx, dy, dw, dh] of [[1, 1, sw - 2, 1], [1, sh - 2, sw - 2, 1], [1, 1, 1, sh - 2], [sw - 2, 1, 1, sh - 2]] as const) dab(tone(hex(c), 0.15), x + dx, y + dy, dw, dh);
    word(text, x + 4, y + 4, ink, down);
    signs.push({ x, y, w: sw, h: sh });
  };
  const ADS = ["SHIP IT", "NO BUGS", "UPGRADE"];
  for (const { i, x, wide, high } of lots) {
    const top = tall - high,
      side = Math.round(wide * 0.2),
      face = wide - side,
      seed = 600 + i * 23,
      glassy = i % 5 === 1,
      neon = NEON[(i * 3) % 5]!,
      body = glassy ? mix(stone, hex(look.mid), 0.7) : mix(stone, [[120, 60, 110], [60, 70, 140], [90, 50, 120]][i % 3] as Rgb, 0.24);
    for (let y = 0; y < high; y++) {
      dab(fogged(tone(body, 0.05), top + y), x, top + y, face);
      dab(fogged(tone(body, -0.32), top + y), x + face, top + y, side);
      dab(fogged(tone(body, 0.3), top + y), x, top + y);
    }
    dab(tone(body, 0.4), x - 1, top, wide + 2, 1);
    dab(tone(body, 0.1), x - 1, top + 1, wide + 2, 2);
    dab(tone(body, -0.45), x, top + 3, wide, 1);
    // What grows on roofs: tanks, vents, masts.
    for (let n = 0; n < 3; n++) {
      const [px, what] = [x + 5 + n * (wide / 3.3), some(seed + n * 9)];
      if (what > 0.66) {
        dab(tone(body, -0.3), px, top - 24, 1, 24);
        dab(tone(body, -0.3), px - 3, top - 18, 7, 1);
        dab(tone(body, -0.3), px - 2, top - 13, 5, 1);
        dab([255, 110, 130], px, top - 25, 1, 2);
        halo(0xff4060, px, top - 25, 1, 1, 9, 0.9);
      } else if (what > 0.25) {
        dab(tone(body, -0.12), px, top - 9, 13, 9);
        dab(tone(body, 0.28), px, top - 9, 13, 1);
        dab(tone(body, -0.4), px + 9, top - 8, 4, 8);
        for (let j = 0; j < 3; j++) dab(tone(body, -0.45), px + 2, top - 7 + j * 2, 6, 1);
      }
    }
    if (glassy) {
      windows(street, x + 3, top + 7, face - 5, high - SHOP - 14, body, 0.05, seed, [5, 7, 4, 5], dark ? 0.5 : 0.4);
      windows(street, x + face + 2, top + 7, side - 3, high - SHOP - 14, body, 0.3, seed + 2, [4, 7, 2, 5], 0.3);
      // Two lines of light, all the way up.
      for (const px of [x, x + face - 1]) {
        dab(tone(hex(neon), 0.5), px, top + 4, 1, high - SHOP - 6);
        halo(neon, px, top + 4, 1, high - SHOP - 6, 9, 0.8);
      }
    } else {
      const [ww, wh, gap] = [[11, 9, 4], [7, 11, 4], [15, 8, 5]][i % 3] as [number, number, number],
        across = Math.floor((face - 6 + gap) / (ww + gap)),
        from = x + Math.round((face - across * (ww + gap) + gap) / 2);
      for (let y = top + 10, row = 0; y + wh < tall - SHOP - 8; y += wh + 9, row++) {
        dab(fogged(tone(body, -0.2), y), x, y + wh + 5, face, 1);
        for (let n = 0; n < across; n++) {
          const [wx, s] = [from + n * (ww + gap), seed + row * 7 + n],
            lit = some(s) < (dark ? 0.52 : 0.42),
            lamp = hex(LAMPS[Math.floor(some(s + 40) ** 1.5 * 4)]!);
          dab(tone(body, -0.5), wx - 1, y - 1, ww + 2, wh + 2);
          for (let j = 0; j < wh; j++) dab(lit ? tone(lamp, 0.12 - (j / wh) * 0.5) : mix(hex(look.off), stone, 0.1 + (j / wh) * 0.4), wx, y + j, ww);
          if (lit) {
            halo(LAMPS[1]!, wx, y, ww, wh, 6, 0.32);
            const what = some(s + 60);
            if (what > 0.8) {
              // Someone, at the window.
              dab([52, 30, 70], wx + (ww >> 1) - 2, y + wh - 5, 4, 5);
              dab([52, 30, 70], wx + (ww >> 1) - 1, y + wh - 8, 2, 3);
            } else if (what > 0.4) for (let j = 0; j < wh - 3; j += 2) dab(tone(lamp, -0.45), wx, y + j, ww); // blinds
            else dab(tone(body, -0.5), wx + (ww >> 1), y, 1, wh);
          } else dab(mix(stone, [190, 190, 255], 0.2), wx + 1, y + 1, 2, 3);
          const extra = some(s + 80);
          if (extra > 0.8) {
            dab(tone(body, 0.24), wx + 1, y + wh + 1, 9, 5);
            dab(tone(body, -0.55), wx + 3, y + wh + 2, 3, 3);
            dab(tone(body, -0.3), wx + 1, y + wh + 6, 9, 1);
          } else if (extra > 0.62) {
            dab(tone(body, 0.3), wx - 2, y + wh - 1, ww + 4, 1);
            for (let j = 0; j < ww + 4; j += 2) dab(tone(body, 0.02), wx - 2 + j, y + wh, 1, 4);
            dab(tone(body, -0.45), wx - 2, y + wh + 4, ww + 4, 1);
          }
        }
      }
      for (const px of [x + face + 3, x + face + 7]) for (let y = top + 4; y < tall - SHOP; y++) dab(tone(body, y % 17 ? -0.5 : 0.1), px, y, 1);
    }
    if (i % 4 === 2 || i % 5 === 1) {
      // A wall of light: whatever it sells, it sells it well.
      const [sw, sh, sx, sy] = [face - 12, 34, x + 6, top + (glassy ? high * 0.3 : 14)],
        c = NEON[(i + 1) % 5]!;
      halo(c, sx, sy, sw, sh, 26, 1);
      dab([26, 16, 52], sx - 2, sy - 2, sw + 4, sh + 4);
      for (let y = 0; y < sh; y++) dab(tone(mix(hex(c), hex(NEON[(i + 3) % 5]!), y / sh), y % 2 ? -0.18 : 0), sx, sy + y, sw);
      const white: Rgb = [255, 246, 250],
        ad = ADS[i % 3]!;
      if (i % 2) {
        for (let n = 0; n < sw; n++) dab(white, sx + n, sy + 20 - Math.abs(Math.sin(n / 5 + i) * Math.sin(n / 13)) * 13, 1, 2);
        for (let n = 0; n < 2; n++) dab(white, sx + 4, sy + 25 + n * 4, sw * (0.7 - n * 0.3), 2);
      } else {
        for (let n = 0; n < 40; n++) dab(white, sx + sw / 2 + Math.cos(n / 6.4) * 8, sy + 12 + Math.sin(n / 6.4) * 8, 2, 1);
        dab(white, sx + sw / 2 - 2, sy + 9, 5, 6);
        word(ad, sx + (sw - typeset(ad).length) / 2, sy + 24, white);
      }
    }
    // The shop: a lit front under a metal canopy, whoever eats or waits there.
    const c = NEON[(i + 2) % 5]!,
      warm = mix(hex(LAMPS[i % 3]!), hex(c), 0.2),
      from = tall - SHOP + 8;
    halo(c, x + 3, from, wide - 8, 22, 20, 0.7);
    for (let y = from; y < tall; y++) dab(tone(warm, 0.06 - ((y - from) / 22) * 0.55), x + 3, y, wide - 8);
    for (let n = 0; n < wide - 14; n += 12) {
      dab(tone(warm, -0.5), x + 5 + n, from + 6, 9, 1);
      for (let j = 0; j < 4; j++) dab(tone(hex(NEON[(n + j + i) % 5]!), -0.2), x + 6 + n + j * 2, from + 3, 1, 3);
    }
    dab(tone(warm, -0.62), x + 3, tall - 7, wide - 8, 7);
    dab(tone(warm, -0.3), x + 3, tall - 8, wide - 8, 1);
    for (let n = 0; n < 4; n++) {
      if (some(seed + n + 200) < 0.36) continue;
      const [px, less] = [x + 8 + n * 14 + Math.round(some(seed + n) * 5), Math.round(some(seed + n + 7) * 2)],
        who = mix([44, 26, 64], hex(NEON[(n + i) % 5]!), 0.1);
      dab(who, px + 1, tall - 18 + less, 3, 3);
      dab(who, px, tall - 14 + less, 5, 7);
      dab(who, px + 1, tall - 7, 1, 7);
      dab(who, px + 3, tall - 7, 1, 7);
      dab(tone(hex(c), 0.2), px + 4, tall - 14 + less, 1, 6);
    }
    dab(tone(body, 0.16), x - 2, from - 4, wide, 3);
    dab(tone(body, -0.5), x - 2, from - 1, wide, 1);
    dab(tone(hex(c), 0.5), x, from, wide - 4, 1);
    const text = SIGNS[i % SIGNS.length]!;
    if (i % 3 !== 2 && high > text.length * 8 + SHOP + 40) hung.push(() => sign(text, x + (i & 1 ? -6 : wide - 8), top + 12 + Math.round(some(seed) * Math.max(0, high - SHOP - 60 - text.length * 8)), neon, true));
    else hung.push(() => sign(text, x + 5, tall - SHOP - 13, neon, false));
  }
  // Two boards on the lowest roofs, that sell the future.
  const board = (at: number, [top, foot]: [string, string], ink: number, deep: number, picture: (x: number, y: number) => void) => {
    const { x: left, wide, high } = lots[at]!,
      [bw, bh] = [Math.max(...[top, foot].map((line) => typeset(line, { bold: true }).length)) + 44, 38],
      [x, y] = [left + Math.round((wide - bw) / 2), tall - high - bh - 9];
    for (let px = x + 8; px < x + bw; px += 26) {
      dab(tone(stone, -0.6), px, y + bh, 2, 9);
      for (let n = 0; n < 9; n++) dab(tone(stone, -0.5), px + 3 + n, y + bh + n);
    }
    halo(ink, x, y, bw, bh, 30, 1.1);
    dab([20, 12, 44], x - 2, y - 2, bw + 4, bh + 4);
    dab(tone(hex(ink), 0.3), x - 1, y - 1, bw + 2, bh + 2);
    // Three flat tones, cut on the slant.
    for (let n = 0; n < bh; n++) for (let px = 0; px < bw; px++) dab(mix(hex(deep), hex(ink), px + n < 34 ? 0.5 : px + n < bw ? 0.18 : 0), x + px, y + n);
    picture(x + 5, y + 6);
    for (const [i, line] of [top, foot].entries())
      for (const [c, d] of [[[20, 12, 44], 1], [i ? [255, 250, 255] : tone(hex(ink), 0.7), 0]] as [Rgb, number][])
        typeset(line, { bold: true }).forEach((dots, n) => {
          for (let row = 0; row < 8; row++) if ((dots >> row) & 1) dab(c, x + 37 + n + d, y + 8 + i * 14 + row + d);
        });
    // Lamps below, turned to it.
    for (let px = x + 12; px < x + bw - 6; px += 24) {
      dab([255, 236, 190], px, y + bh + 1, 5, 1);
      halo(0xffd890, px, y + bh - 2, 5, 2, 9, 0.7);
    }
  };
  hung.push(() =>
    board(7, ["YOUR JOB,", "BUT FASTER"], 0x3aa8ff, 0x2a2080, (x, y) => {
      // The face of who wants it.
      for (const [dx, dy, dw, dh, c] of [[1, 0, 24, 20, 0x14122e], [0, 1, 26, 18, 0x14122e], [2, 1, 22, 18, 0xe4e8fc], [1, 2, 24, 16, 0xe4e8fc], [3, 4, 20, 12, 0x1a1840], [6, 7, 4, 4, 0x8ee8ff], [16, 7, 4, 4, 0x8ee8ff], [9, 13, 8, 1, 0x8ee8ff], [8, 12, 1, 1, 0x8ee8ff], [17, 12, 1, 1, 0x8ee8ff], [5, 20, 16, 7, 0x14122e], [11, 20, 4, 2, 0xff4c68], [12, 22, 2, 4, 0xff4c68]] as const) dab(hex(c), x + dx, y + dy, dw, dh);
    }),
  );
  hung.push(() =>
    board(4, ["WE SHIP", "ON FRIDAYS"], 0xff5aa8, 0x6a1c60, (x, y) => {
      // A rocket, on its side of the week.
      for (let n = 0; n < 20; n++) {
        const half = Math.round(5 * Math.sin(Math.min(1, (n + 2) / 13) * Math.PI * 0.5));
        dab([20, 12, 44], x + 12 - half, y - 2 + n, half * 2 + 3, 1);
        dab([250, 240, 252], x + 13 - half, y - 2 + n, half * 2 + 1, 1);
        dab([190, 160, 214], x + 13 - half, y - 2 + n, half, 1);
      }
      dab([56, 180, 236], x + 12, y + 6, 4, 4);
      dab([255, 76, 104], x + 5, y + 12, 3, 7);
      dab([255, 76, 104], x + 19, y + 12, 3, 7);
      dab([255, 180, 70], x + 10, y + 18, 7, 4);
      dab([255, 240, 180], x + 12, y + 18, 3, 7);
    }),
  );
  // Two alleys, with a string of lanterns across, and cables everywhere.
  for (const x of [382, 812]) {
    for (let n = 0; n <= 56; n++) {
      const y = tall - 62 + Math.sin((n / 56) * Math.PI) * 9;
      dab([40, 26, 66], x - 4 + n, y);
      if (n % 11 !== 5) continue;
      halo(0xff9040, x - 6 + n, y + 2, 4, 4, 13, 0.9);
      dab([240, 120, 70], x - 6 + n, y + 1, 5, 5);
      dab([255, 220, 150], x - 5 + n, y + 2, 3, 3);
    }
    halo(0xff70a0, x + 6, tall - 30, 36, 30, 34, 0.8);
  }
  for (let i = 0; i < 12; i++) {
    const [x, y, long] = [(i * WIDE) / 12, tall * (0.36 + some(i + 640) * 0.34), 60 + some(i + 660) * 60];
    for (let n = 0; n <= long; n++) dab(tone(stone, -0.6), x + n, y + Math.sin((n / long) * Math.PI) * 13);
  }
  for (const hang of hung) hang();
  street.done();
  const front: Layer = { c: street.c, y: horizon - tall, pace: 0.3 };
  layers.push(front);

  // Between the street and the game, a veil of light.
  const veil = canvasOf(w, ground),
    v = veil.getContext("2d")!,
    mist = v.createImageData(veil.width, veil.height);
  for (let y = 0; y < veil.height; y++)
    for (let x = 0; x < veil.width; x++) {
      const near = Math.max(0, 1 - Math.abs(y - horizon) / (y < horizon ? 80 * big : 40));
      mist.data.set([...haze, (Math.floor(near * near * 6 + bayer(x, y)) / 6) * (dark ? 90 : 110)], (y * veil.width + x) * 4);
    }
  v.putImageData(mist, 0, 0);

  // The walkway seen from the side: a lit edge, plates, then beams, pipes and lamps going down.
  const down = h - ground,
    TILE = 192,
    { c: soil, dab: dig, halo: warm, word: stamp, done } = strip(down, look.shine, TILE),
    slab = hex(look.slab),
    steel = hex(look.under),
    sunk = (t: number, y: number) => tone(steel, t - Math.min(0.55, y / 150));
  for (let y = 0; y < down; y++) dig(sunk(-0.22, y), 0, y, TILE);
  // Panels, bolted: some breathe, some blink.
  for (let y = 38, row = 0; y < down; y += 38, row++)
    for (let i = 0; i < 4; i++) {
      const x = i * 48 + 10;
      dig(sunk(-0.05, y), x, y, 37, 34);
      dig(sunk(0.16, y), x, y, 37, 1);
      dig(sunk(-0.4, y), x, y + 33, 37, 1);
      for (const [dx, dy] of [[2, 2], [34, 2], [2, 30], [34, 30]] as const) dig(sunk(0.34, y), x + dx, y + dy);
      if ((i + row) % 4 === 1) for (let n = 0; n < 5; n++) dig(sunk(-0.5, y), x + 8, y + 9 + n * 4, 21, 2);
      if ((i + row) % 4 === 3) for (let n = 0; n < 6; n++) dig(some(n + row * 6) > 0.4 ? tone(hex(NEON[n % 3]!), -0.2) : sunk(-0.6, y), x + 8 + n * 4, y + 9, 2, 2);
    }
  for (let x = 0; x < TILE; x += 48)
    for (let y = 9; y < down; y++) for (let n = 0; n < 9; n++) dig(sunk([0.3, 0.14, 0.1, 0.06, 0.02, -0.02, -0.1, -0.2, -0.36][n]!, y), x + n, y);
  for (const [y, c, wide] of [[16, 0x38dcec, 5], [24, 0xff4ca8, 7]] as const)
    for (let n = 0; n < wide; n++) dig(tone(mix(steel, hex(c), 0.16), [0.16, 0.42, 0.16, 0, -0.18, -0.36, -0.55][n]!), 0, y + n, TILE);
  for (const x of [60, 156]) for (let n = 0; n < 17; n++) dig(tone(steel, n < 2 ? 0.4 : -0.1), x, 15 + n, 5, 1);
  warm(0xffb060, 122, 12, 14, 2, 26, 1.2);
  dig([255, 226, 170], 122, 12, 14, 2);
  stamp("MAIN", 24, 48, sunk(0.3, 48));
  for (let y = 0; y < 9; y++) dig(tone(slab, [0.75, 0.3, 0.16, 0.1, 0.05, -0.02, -0.12, -0.28, -0.6][y]!), 0, y, TILE);
  for (let x = 0; x < TILE; x += 32) {
    dig(tone(slab, -0.45), x, 1, 1, 8);
    dig(tone(slab, 0.45), x + 1, 1, 1, 6);
  }
  const edge = hex(NEON[1]!);
  warm(NEON[1]!, 0, 9, TILE, 2, 12, 0.9);
  done();
  dig(tone(edge, 0.5), 0, 9, TILE);
  dig(tone(edge, -0.2), 0, 10, TILE);

  return { look, sky, storm, layers, towers, ghosts, front, signs, veil, horizon, soil, tile: TILE, big };
}
export type Scenery = ReturnType<typeof makeScenery>;

/** A carp of light, as long as a building, that swims between the towers: one picture for each beat of its tail. */
export function hologram(big: number, beat: number): Sprite {
  const [long, tall] = [Math.round(170 * big), Math.round(84 * big)],
    c = canvasOf(long, tall),
    pen = c.getContext("2d")!,
    image = pen.createImageData(long, tall),
    swing = (beat / 8) * Math.PI * 2;
  /** How far the fish is from its spine at `t`, from the head to the tail. */
  const half = (t: number) => (t < 0.72 ? 0.17 * Math.sin(Math.min(1, t / 0.72 + 0.06) ** 0.62 * Math.PI) + 0.025 : 0.025);
  for (let x = 0; x < long; x++) {
    const t = 1 - x / long,
      bend = Math.sin(swing + t * 5) * t ** 1.6 * 0.13;
    for (let y = 0; y < tall; y++) {
      const at = y / tall - 0.5 - bend,
        d = Math.abs(at),
        body = d < half(t),
        // A forked tail, a fin on the back, two below, and whiskers.
        tail = t > 0.7 && d < (t - 0.7) * 1.25 && d > (t - 0.84) * 1.5,
        back = t > 0.26 && t < 0.6 && at < 0 && d < half(t) + 0.13 * Math.sin(((t - 0.26) / 0.34) ** 0.7 * Math.PI),
        below = at > 0 && ((t > 0.24 && t < 0.4 && d < half(t) + (t - 0.24) * 0.9) || (t > 0.5 && t < 0.62 && d < half(t) + (t - 0.5) * 0.8)),
        whisker = t < 0.05 && Math.abs(d - 0.05 - (0.05 - t) * 1.6) < 0.012;
      if (!body && !tail && !back && !below && !whisker) continue;
      const rim = whisker || (body && half(t) - d < 0.022),
        fin = !body && !rim,
        eye = Math.hypot(x - long * 0.93, (at + 0.03) * tall) < 1.8 * Math.sqrt(big),
        scales = body && t > 0.16 && t < 0.72 && (x + (Math.floor(at * 16 + 8) & 1) * 4) % 8 < 1.5,
        patch = body && Math.sin(t * 19 + 0.6) + Math.sin(at * 14 + t * 7) > 0.55;
      if (!rim && !eye && y % 3 === 2) continue; // the lines it is made of
      const much = eye ? 1 : rim ? 0.95 : scales ? 0.8 : fin ? ((x + y) % 5 < 2 ? 0.6 : 0.26) : patch ? 0.62 : 0.34;
      image.data.set([...(eye ? [255, 255, 255] : patch || (fin && tail) ? [255, 96, 176] : [84, 228, 244]), much * 255], (y * long + x) * 4);
    }
  }
  pen.putImageData(image, 0, 0);
  return { c, x: long >> 1, y: tall >> 1 };
}

/** A bolt of lightning down to the roofs, `tall` pixels high, with a branch or two. */
export function lightning(tall: number, seed: number): Sprite {
  const wide = Math.round(tall * 0.9),
    c = canvasOf(wide, tall),
    pen = c.getContext("2d")!;
  const run = (from: number, y: number, to: number, lean: number, thick: number, n: number) => {
    let x = from;
    for (let j = 0; y < to; j++) {
      const long = 5 + Math.floor(some(n + j) * 9),
        next = x + (some(n + j * 3 + 1) - 0.5 + lean) * long * 1.8;
      for (let i = 0; i < long && y < to; i++, y++) {
        const px = Math.round(x + ((next - x) * i) / long);
        pen.fillStyle = "rgb(214 130 255)";
        pen.fillRect(px - 1, y, thick + 2, 1);
        pen.fillStyle = "#fff";
        pen.fillRect(px, y, thick, 1);
      }
      x = next;
      if (thick > 1 && some(n + j * 5 + 2) > 0.74) run(x, y, Math.min(to, y + tall * 0.3), some(n + j) > 0.5 ? 0.55 : -0.55, 1, n + j * 17 + 9);
    }
  };
  run(wide / 2, 0, tall, 0, 2, seed * 101 + 5);
  return { c, x: wide >> 1, y: 0 };
}
