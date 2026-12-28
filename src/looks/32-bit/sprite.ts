/** The brush of the 32-bit look: six tones, 15-bit colours, and the typeface of the page cut out in pixels. */
import { baker, canvasOf, css, mix, penOf, type Rgb, type Sprite } from "../pixels.ts";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** From 0 to 1, the order in which the pixels of a 4 by 4 square turn on. */
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;
/** The same over 8 by 8, for a longer fade. */
export const bayer8 = (x: number, y: number) => bayer(x, y) + (BAYER[((y >> 2) & 1) * 4 + ((x >> 2) & 1)]! / 4 - 1.5) / 64;

/** 15-bit colours, dithered, and no half-clear pixel. */
export function quantise(c: HTMLCanvasElement) {
  const pen = penOf(c),
    image = pen.getImageData(0, 0, c.width, c.height),
    { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    const p = i / 4,
      b = bayer(p % c.width, Math.floor(p / c.width));
    for (let k = 0; k < 3; k++) data[i + k] = (Math.min(31, Math.floor((data[i + k]! / 255) * 31 + b)) * 255) / 31;
    data[i + 3] = data[i + 3]! / 255 > b ? 255 : 0;
  }
  pen.putImageData(image, 0, 0);
  return c;
}

const COOL: Rgb = [30, 22, 84],
  WARM: Rgb = [255, 244, 196];
/** From the deepest shadow to the highlight: darker is bluer, lighter is warmer. */
export const ramp = (c: Rgb): Rgb[] => [
  mix(mix(c, [0, 0, 0], 0.42), COOL, 0.3),
  mix(mix(c, [0, 0, 0], 0.2), COOL, 0.2),
  c,
  mix(c, WARM, 0.22),
  mix(c, WARM, 0.5),
  mix(c, WARM, 0.82),
];
/** The tone of a surface facing (x, y, z), under a light from the top left. */
export const tone = (x: number, y: number, z: number, px: number, py: number, grain = 0.1) => {
  const l = x * -0.5 + y * -0.64 + z * 0.58 + (bayer(px, py) - 0.5) * grain;
  return l < 0.12 ? 0 : l < 0.4 ? 1 : l < 0.74 ? 2 : l < 0.9 ? 3 : l < 0.985 ? 4 : 5;
};

export const bake = baker({ ramp, tone: (x, y, z, px, py) => tone(x, y, z, px, py, 0.03), round: 9, tint: (c) => c });

/** Words cut out without smoothing, around their middle. */
export function letter(text: string, size: number, c: Rgb, family: string, edge?: Rgb, flip = false): Sprite {
  const pen = penOf(canvasOf(1, 1)),
    font = `800 ${size}px ${family}`;
  pen.font = font;
  const out = canvasOf(pen.measureText(text).width + 6, size * 1.3 + 4),
    [w, h] = [out.width, out.height],
    p = penOf(out);
  p.font = font;
  p.textBaseline = "middle";
  p.lineJoin = "round";
  if (flip) p.setTransform(-1, 0, 0, 1, w, 0);
  if (edge) {
    p.strokeStyle = css(edge);
    p.lineWidth = 3;
    p.strokeText(text, 3, h / 2);
  }
  p.fillStyle = css(c);
  p.fillText(text, 3, h / 2);
  const image = p.getImageData(0, 0, w, h);
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = image.data[i]! > 110 ? 255 : 0;
  p.putImageData(image, 0, 0);
  return { c: out, x: Math.floor(w / 2), y: Math.floor(h / 2) };
}

/** The same outline, in one colour. */
export function shadowOf({ c, x, y }: Sprite, colour: string): Sprite {
  const out = canvasOf(c.width, c.height),
    pen = out.getContext("2d")!;
  pen.drawImage(c, 0, 0);
  pen.globalCompositeOperation = "source-in";
  pen.fillStyle = colour;
  pen.fillRect(0, 0, c.width, c.height);
  return { c: out, x, y };
}
