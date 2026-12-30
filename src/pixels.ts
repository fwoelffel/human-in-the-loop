/** Small tools for pictures made of pixels: canvases, colours, and chance that is always the same. */
export interface Sprite {
  c: HTMLCanvasElement;
  /** Where the origin of the drawing sits in the picture. */ x: number;
  y: number;
}
export type Rgb = [number, number, number];

export const canvasOf = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
};
/** A context read back often, which the browser then keeps out of the graphics card. */
export const penOf = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!;
export const mix = (a: Rgb, b: Rgb, t: number) => a.map((v, i) => v + (b[i]! - v) * t) as Rgb;
export const hex = (c: number): Rgb => [c >> 16, (c >> 8) & 255, c & 255];
export const css = (c: Rgb) => `rgb(${c.map(Math.round).join(" ")})`;
/** The same number for the same place, from 0 to 1. */
export const some = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Where a strip of `n` pixels that repeats has slid to; a course starts left of its origin. */
export const wrap = (x: number, n: number) => ((Math.floor(x) % n) + n) % n;
