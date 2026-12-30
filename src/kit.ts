/**
 * How sprites are made: each is drawn with curves, four times too big, then brought down to its pixels.
 * A pixel takes the commonest colour of its block, never an average, so that edges stay edges. Then come a dark
 * outline, and the light of the street on both sides: pink from ahead, cyan from behind.
 */
import { canvasOf, css, hex, mix, penOf, type Rgb, type Sprite } from "./pixels.ts";

const FINE = 4, // how much bigger than its pixels a sprite is drawn
  INK: Rgb = [20, 12, 44],
  PINK: Rgb = [255, 128, 196],
  CYAN: Rgb = [96, 220, 255];
/** Lighter and warmer above 0, deeper and bluer below; from -1 to 1. */
export const tone = (c: Rgb, t: number) => mix(c, t > 0 ? [255, 236, 226] : [24, 12, 62], Math.abs(t));
/** The threshold of a pixel in a gradient made of dots, from 0 to 1. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;

/** A sprite, and the lights it carries: x, y, radius (in pixels from its origin) and colour. */
export interface Picture extends Sprite {
  lights: [number, number, number, number][];
}
type Shape = string | Path2D;
export type P = [number, number];
export interface Hand {
  /** A shape in three flat tones, inked. */ part(d: Shape, c: number, o?: { deep?: number; thick?: number }): void;
  /** A shape of one colour. */ flat(d: Shape, c: number, a?: number): void;
  line(d: Shape, c: number, wide: number): void;
  /** A supple tube through a few points, as wide as told at each. */ limb(points: P[], wide: number[], c: number): void;
  /** Draws elsewhere, turned (in radians) and scaled. */ at(x: number, y: number, draw: () => void, turn?: number, sx?: number, sy?: number): void;
  light(x: number, y: number, r: number, c: number): void;
  /** One pixel exactly, over all the rest. */ dot(x: number, y: number, c: number, w?: number, h?: number): void;
}

/** A tube as a closed curve. */
function tube(points: P[], wide: number[]) {
  const left: P[] = [],
    right: P[] = [];
  points.forEach(([x, y], i) => {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!],
      t = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2,
      [dx, dy] = [Math.cos(t) * wide[i]!, Math.sin(t) * wide[i]!];
    left.push([x + dx, y + dy]);
    right.unshift([x - dx, y - dy]);
  });
  const path = new Path2D(),
    round = [...left, ...right],
    half = (i: number): P => {
      const [a, b] = [round[i]!, round[(i + 1) % round.length]!];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
  path.moveTo(...half(round.length - 1));
  round.forEach((p, i) => path.quadraticCurveTo(...p, ...half(i)));
  path.closePath();
  // Round ends, and a joint that never pinches.
  points.forEach(([x, y], i) => {
    path.moveTo(x + wide[i]! * 0.96, y);
    path.arc(x, y, wide[i]! * 0.96, Math.PI * 2, 0, true); // the way the curve turns
  });
  return path;
}

/** Makes sprites at `k` pixels in a unit. `box` is what to keep, in units around the origin: left, top, right, bottom. */
export const makeKit = (k: number) => (box: [number, number, number, number], draw: (h: Hand) => void, o: { bare?: boolean } = {}): Picture => {
  const [l, t] = [Math.floor(box[0] * k) - 2, Math.floor(box[1] * k) - 2],
    out = canvasOf(box[2] * k + 2 - l, box[3] * k + 2 - t),
    [w, h] = [out.width, out.height],
    // Read back, never shown: only such a canvas may stay out of the graphics card, or Safari drops to 10 pictures a second.
    big = canvasOf(w * FINE, h * FINE).getContext("2d", { willReadFrequently: true })!,
    lights: Picture["lights"] = [],
    dots: [number, number, number, number, number][] = [];
  big.setTransform(k * FINE, 0, 0, k * FINE, -l * FINE, -t * FINE);
  big.lineCap = big.lineJoin = "round";
  /** Where a point of the drawing lands, in pixels of the sprite. */
  const spot = (x: number, y: number) => {
    const p = new DOMPoint(x, y).matrixTransform(big.getTransform());
    return [p.x / FINE, p.y / FINE] as const;
  };
  const path = (d: Shape) => (typeof d === "string" ? new Path2D(d) : d);
  const hand: Hand = {
    part(d, c, { deep = 0.44, thick = 1.5 } = {}) {
      const shape = path(d),
        base = hex(c),
        // The light comes from the top right, however the part is turned.
        m = big.getTransform(),
        away = new DOMPoint(-thick * k * FINE, thick * 0.8 * k * FINE).matrixTransform(new DOMMatrix([m.a, m.b, m.c, m.d, 0, 0]).inverse());
      // Inked, as on a cel: a line of its own colour around each part.
      big.strokeStyle = css(tone(base, -0.82));
      big.lineWidth = thick < 0.8 ? 1 : 1.6;
      big.stroke(shape);
      // What a step away from the light leaves bare is lit; what a longer step towards it leaves bare is in the shade.
      big.save();
      big.fillStyle = css(tone(base, 0.42));
      big.fill(shape);
      big.clip(shape);
      big.translate(away.x * 0.45, away.y * 0.45);
      big.fillStyle = css(tone(base, -deep));
      big.fill(shape);
      big.clip(shape);
      big.translate(-away.x * 1.9, -away.y * 1.9);
      big.fillStyle = css(base);
      big.fill(shape);
      big.restore();
    },
    flat(d, c, a = 1) {
      big.globalAlpha = a;
      big.fillStyle = css(hex(c));
      big.fill(path(d));
      big.globalAlpha = 1;
    },
    line(d, c, wide) {
      big.strokeStyle = css(hex(c));
      big.lineWidth = wide;
      big.stroke(path(d));
    },
    limb: (points, wide, c) => hand.part(tube(points, wide), c, { thick: Math.min(1.3, Math.max(...wide) * 0.5) }),
    at(x, y, inside, turn = 0, sx = 1, sy = sx) {
      big.save();
      big.translate(x, y);
      big.rotate(turn);
      big.scale(sx, sy);
      inside();
      big.restore();
    },
    light(x, y, r, c) {
      const [px, py] = spot(x, y);
      lights.push([Math.round(px) + l, Math.round(py) + t, Math.max(2, Math.round(r * k)), c]);
    },
    dot(x, y, c, dw = 1, dh = 1) {
      const [px, py] = spot(x, y);
      dots.push([Math.floor(px), Math.floor(py), dw, dh, c]);
    },
  };
  draw(hand);

  const from = big.getImageData(0, 0, w * FINE, h * FINE).data,
    whole = new Uint32Array(from.buffer),
    pen = penOf(out),
    image = pen.createImageData(w, h),
    { data } = image,
    colours: (Rgb | undefined)[] = [],
    votes = new Int32Array(FINE * FINE * 5); // of a block: each colour, how many points want it, and their sum
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // Most blocks hold one colour, or nothing: no vote needed.
      const first = (y * FINE * w + x) * FINE;
      let same = true;
      for (let j = 0; same && j < FINE; j++) for (let i = 0; i < FINE; i++) if (whole[first + j * w * FINE + i] !== whole[first]) same = false;
      if (same) {
        colours.push(from[first * 4 + 3]! < 128 ? undefined : [from[first * 4]!, from[first * 4 + 1]!, from[first * 4 + 2]!]);
        continue;
      }
      let there = 0,
        kinds = 0,
        best = 0;
      for (let j = 0; j < FINE; j++)
        for (let i = 0; i < FINE; i++) {
          const n = (first + j * w * FINE + i) * 4;
          if (from[n + 3]! < 128) continue;
          there++;
          const key = ((from[n]! >> 5) << 6) | ((from[n + 1]! >> 5) << 3) | (from[n + 2]! >> 5);
          let at = 0;
          while (at < kinds && votes[at * 5] !== key) at++;
          if (at === kinds) votes.fill(0, at * 5 + 1, ++kinds * 5);
          votes[at * 5] = key;
          votes[at * 5 + 1]!++;
          for (let q = 0; q < 3; q++) votes[at * 5 + 2 + q]! += from[n + q]!;
          if (votes[at * 5 + 1]! > votes[best * 5 + 1]!) best = at;
        }
      const [count, r, g, b] = votes.subarray(best * 5 + 1) as unknown as [number, number, number, number];
      colours.push(there >= (FINE * FINE) / 2 ? [r / count, g / count, b / count] : undefined);
    }
  const has = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && !!colours[y * w + x];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let c = colours[y * w + x];
      if (c) {
        const [before, after] = [has(x - 1, y), has(x + 1, y)];
        if (!o.bare && before !== after) c = mix(c, after ? CYAN : PINK, after ? 0.3 : 0.42);
        else if (!o.bare && !has(x, y - 1)) c = tone(c, 0.2);
      } else if (!o.bare && (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1))) c = INK;
      if (c) data.set([...c, 255], (y * w + x) * 4);
    }
  pen.putImageData(image, 0, 0);
  for (const [x, y, dw, dh, c] of dots) {
    pen.fillStyle = css(hex(c));
    pen.fillRect(x, y, dw, dh);
  }
  return { c: out, x: -l, y: -t, lights };
};

/** A round light, to add to what is behind: a few steps, joined by dots. */
export const halo = (r: number, c: number, strong = 0.5): Sprite => {
  const out = canvasOf(r * 2, r * 2),
    pen = penOf(out),
    image = pen.createImageData(r * 2, r * 2),
    colour = hex(c);
  for (let y = 0; y < r * 2; y++)
    for (let x = 0; x < r * 2; x++) {
      const far = 1 - Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
      if (far > 0) image.data.set([...colour, (Math.floor(far * far * 7 + bayer(x, y)) / 7) * strong * 255], (y * r * 2 + x) * 4);
    }
  pen.putImageData(image, 0, 0);
  return { c: out, x: r, y: r };
};
