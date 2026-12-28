/** The brush of the 16-bit look: four flat tones, 512 colours, and letters of its own (font.ts). */
import { baker, canvasOf, css, mix, penOf, type Rgb, type Sprite } from "../pixels.ts";
import { typeset } from "./font.ts";

/** The nearest of the 512 colours: eight steps of red, green and blue. */
export const snap = (c: Rgb) => c.map((v) => (Math.round((Math.max(0, Math.min(255, v)) / 255) * 7) * 255) / 7) as Rgb;
export const ink = (c: Rgb) => css(snap(c));

const COOL: Rgb = [30, 22, 110],
  WARM: Rgb = [255, 250, 190];
/** Shadow, colour, light, shine: darker is bluer, lighter is warmer. */
export const ramp = (c: Rgb): Rgb[] => [mix(mix(c, [0, 0, 0], 0.36), COOL, 0.26), c, mix(c, WARM, 0.42), mix(c, WARM, 0.85)].map((v) => snap(v as Rgb));
/** The tone of a surface facing (x, y, z), under a light from the top left; one pixel in two where two tones meet. */
export const tone = (x: number, y: number, z: number, px: number, py: number) => {
  const l = x * -0.5 + y * -0.64 + z * 0.58 + ((px + py) & 1 ? 0.035 : -0.035);
  return l < 0.3 ? 0 : l < 0.83 ? 1 : l < 0.965 ? 2 : 3;
};

export const bake = baker({
  ramp,
  tone,
  round: 7,
  finish: snap,
  // Brighter: the screens of the time were not shy.
  tint: (c) => {
    const grey = (Math.max(...c) + Math.min(...c)) / 2;
    return c.map((v) => Math.max(0, Math.min(255, grey + (v - grey) * 1.4))) as Rgb;
  },
  type: (text, size) => ({ line: typeset(text.replace(" ×", "×"), { tiny: size < 10, bold: text.length < 5 }), tall: size < 10 ? 5 : 7 }),
});

/** Words around their middle, lighter at the top. */
export function letter(text: string, c: Rgb, o: { edge?: Rgb; bold?: boolean } = {}): Sprite {
  const line = typeset(text, o),
    out = canvasOf(line.length + 2, 10),
    pen = out.getContext("2d")!,
    dab = (colour: string, grow: number) => {
      pen.fillStyle = colour;
      line.forEach((dots, x) => {
        for (let y = 0; y < 8; y++) if ((dots >> y) & 1) pen.fillRect(x + 1 - grow, y + 1 - grow, 1 + grow * 2, 1 + grow * 2);
      });
    };
  if (o.edge) dab(ink(o.edge), 1);
  dab(ink(c), 0);
  if (o.edge) {
    pen.globalCompositeOperation = "source-atop";
    pen.fillStyle = ink(mix(c, [40, 30, 140], 0.28));
    line.forEach((dots, x) => {
      for (let y = 4; y < 8; y++) if ((dots >> y) & 1) pen.fillRect(x + 1, y + 1, 1, 1);
    });
  }
  return { c: out, x: out.width >> 1, y: 5 };
}

/** The same outline in one colour, one pixel in two: no console of the time could do half-clear. */
export function ghostOf({ c, x, y }: Sprite, colour: string): Sprite {
  const out = canvasOf(c.width, c.height),
    pen = out.getContext("2d")!;
  pen.drawImage(c, 0, 0);
  pen.globalCompositeOperation = "source-in";
  pen.fillStyle = colour;
  pen.fillRect(0, 0, c.width, c.height);
  for (let py = 0; py < c.height; py++) for (let px = py & 1; px < c.width; px += 2) pen.clearRect(px, py, 1, 1);
  return { c: out, x, y };
}

/** Closes what is painted on a canvas with a line of one pixel. */
export function outlined(c: HTMLCanvasElement, colour: Rgb) {
  const pen = penOf(c),
    [w, h] = [c.width, c.height],
    { data } = pen.getImageData(0, 0, w, h),
    has = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3]! > 0;
  pen.fillStyle = ink(colour);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!has(x, y) && (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1))) pen.fillRect(x, y, 1, 1);
  return c;
}
