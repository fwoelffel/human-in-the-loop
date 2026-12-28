/**
 * What the looks made of sprites share: small pictures cut out of the drawings of art.ts, coloured by style.css, without
 * smoothing. Each shape is swollen like a cushion, lit from the top left, and closed by a dark line of one pixel.
 * Its colours and its tones are the look's own: its `Brush`. It knows nothing of the game.
 */
export interface Sprite {
  c: HTMLCanvasElement;
  /** Where the origin of the drawing sits in the picture. */ x: number;
  y: number;
}
export type Rgb = [number, number, number];
export type Pen = CanvasRenderingContext2D;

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
const probe = penOf(canvasOf(1, 1)),
  colours = new Map<string, Rgb>();
/** Any CSS colour, as numbers. */
const colour = (c: string): Rgb => {
  let known = colours.get(c);
  if (!known) {
    probe.fillStyle = c;
    probe.fillRect(0, 0, 1, 1);
    known = [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)] as Rgb;
    colours.set(c, known);
  }
  return known;
};

const num = (e: Element, k: string) => Number(e.getAttribute(k) ?? 0);
const outline = (e: Element): Path2D | undefined => {
  const p = new Path2D();
  switch (e.tagName) {
    case "path":
      return new Path2D(e.getAttribute("d") ?? "");
    case "rect":
      p.roundRect(num(e, "x"), num(e, "y"), Math.max(0, num(e, "width")), num(e, "height"), num(e, "rx"));
      return p;
    case "circle":
      p.arc(num(e, "cx"), num(e, "cy"), num(e, "r"), 0, 7);
      return p;
    case "ellipse":
      p.ellipse(num(e, "cx"), num(e, "cy"), num(e, "rx"), num(e, "ry"), 0, 0, 7);
      return p;
  }
};

/** How far each pixel of a mask is from its edge. */
function depth(mask: Uint8Array, w: number, h: number) {
  const d = new Float32Array(w * h),
    at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]!);
  let most = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (mask[y * w + x]) d[y * w + x] = Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4);
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--)
      if (mask[y * w + x]) {
        const i = y * w + x;
        d[i] = Math.min(d[i]!, at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
        most = Math.max(most, d[i]!);
      }
  return { d, most };
}

/** Clouds or trees: balls lit from the top left, joined at both ends of the strip. `pick` gives the tone of a pixel, facing (x, y, z), at (px, py). */
export function balls(w: number, h: number, list: [number, number, number][], colours: Rgb[], pick: (x: number, y: number, z: number, px: number, py: number) => number) {
  const c = canvasOf(w, h),
    pen = penOf(c),
    image = pen.createImageData(c.width, c.height),
    height = new Float32Array(c.width * c.height).fill(-1);
  for (const [bx, by, r] of list)
    for (let y = Math.max(0, Math.floor(by - r)); y < Math.min(c.height, by + r); y++)
      for (let x = Math.floor(bx - r); x < bx + r; x++) {
        const [dx, dy] = [x - bx, y - by],
          z = Math.sqrt(r * r - dx * dx - dy * dy),
          i = y * c.width + ((x % c.width) + c.width) % c.width;
        if (!(z > height[i]!)) continue;
        height[i] = z;
        image.data.set([...colours[pick(dx / r, dy / r, z / r, x, y)]!, 255], i * 4);
      }
  pen.putImageData(image, 0, 0);
  return c;
}

export interface Brush {
  /** The tones of a colour, from the deepest shadow to the highlight. */ ramp(c: Rgb): Rgb[];
  /** The tone of a surface facing (x, y, z), at (px, py). */ tone(x: number, y: number, z: number, px: number, py: number): number;
  /** How thick a shape gets, at most. */ round: number;
  /** What becomes of a colour of the style sheet. */ tint(c: Rgb): Rgb;
  /** Letters of its own, in columns of dots; the typeface of the page otherwise. */ type?(text: string, size: number): { line: number[]; tall: number };
  /** A last word on each pixel. */ finish?(c: Rgb): Rgb;
}
const EDGE: Rgb = [30, 22, 84];
/**
 * Turns the inside of an SVG element into a sprite. `base` places it, `box` is the part to keep, in pixels around the
 * origin. The element may be hidden, but has to be in the page: its colours come from the style sheet.
 */
export const baker = (brush: Brush) => (root: Element, base: DOMMatrix, box: [number, number, number, number]): Sprite => {
  const hue = (c: string) => brush.tint(colour(c));
  const [left, top] = box.map(Math.floor) as [number, number],
    out = canvasOf(box[2], box[3]),
    [w, h] = [out.width, out.height],
    cut = penOf(canvasOf(w, h)),
    pen = penOf(out),
    image = pen.createImageData(w, h),
    { data } = image;

  const put = (i: number, c: Rgb, a: number) => {
    const under = data[i * 4 + 3]! / 255,
      k = under ? a : 1;
    for (let n = 0; n < 3; n++) data[i * 4 + n] = data[i * 4 + n]! * (1 - k) + c[n]! * k;
    data[i * 4 + 3] = Math.max(under, a) * 255;
  };
  /** Cuts a shape out, then paints it. */
  const stamp = (m: DOMMatrix, draw: () => void, c: Rgb, o: { a: number; edge?: Rgb; flat?: boolean; least?: number }) => {
    cut.setTransform(1, 0, 0, 1, 0, 0);
    cut.clearRect(0, 0, w, h);
    cut.setTransform(new DOMMatrix([1, 0, 0, 1, -left, -top]).multiply(m));
    cut.fillStyle = cut.strokeStyle = "#000";
    draw();
    const from = cut.getImageData(0, 0, w, h).data,
      mask = new Uint8Array(w * h);
    for (let i = 0; i < mask.length; i++) mask[i] = from[i * 4 + 3]! > (o.least ?? 120) ? 1 : 0;
    const has = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && !!mask[y * w + x];
    if (o.edge)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (!mask[y * w + x] && (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1))) put(y * w + x, o.edge, 1);
    const { d, most } = o.flat ? { d: undefined, most: 0 } : depth(mask, w, h);
    // Too small to be round.
    if (!d || most < 2) {
      for (let i = 0; i < mask.length; i++) if (mask[i]) put(i, c, o.a);
      return;
    }
    const round = Math.min(most, brush.round),
      tones = brush.ramp(c),
      rise = (x: number, y: number) => {
        if (!has(x, y)) return 0;
        const t = 1 - Math.min(1, d[y * w + x]! / round);
        return Math.sqrt(1 - t * t) * round * 0.55;
      };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!mask[y * w + x]) continue;
        const nx = rise(x - 1, y) - rise(x + 1, y) + (rise(x - 1, y - 1) - rise(x + 1, y + 1)) * 0.5 + (rise(x - 1, y + 1) - rise(x + 1, y - 1)) * 0.5,
          ny = rise(x, y - 1) - rise(x, y + 1) + (rise(x - 1, y - 1) - rise(x + 1, y + 1)) * 0.5 + (rise(x + 1, y - 1) - rise(x - 1, y + 1)) * 0.5,
          n = Math.hypot(nx, ny, 4);
        put(y * w + x, tones[brush.tone(-nx / n, -ny / n, 4 / n, x + left, y + top)]!, o.a);
      }
  };

  const walk = (e: Element, m: DOMMatrix, a: number) => {
    const style = getComputedStyle(e);
    if (style.display === "none") return;
    a *= Number(style.opacity);
    if (e.tagName === "text") {
      const size = parseFloat(style.fontSize),
        dots = brush.type?.(e.textContent, size);
      if (dots) {
        const spot = new DOMPoint(num(e, "x"), num(e, "y")).matrixTransform(m),
          from = Math.round(spot.x - (style.textAnchor === "middle" ? dots.line.length / 2 : 0)) - left,
          base = Math.round(spot.y) - top - dots.tall,
          c = hue(style.fill);
        dots.line.forEach((column, n) => {
          for (let y = 0; y < 8; y++) {
            const [px, py] = [m.a < 0 ? from - n : from + n, base + y];
            if ((column >> y) & 1 && px >= 0 && px < w && py >= 0 && py < h) put(py * w + px, c, 1);
          }
        });
        return;
      }
      stamp(
        m,
        () => {
          cut.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
          cut.textAlign = style.textAnchor === "middle" ? "center" : "left";
          cut.fillText(e.textContent, num(e, "x"), num(e, "y"));
        },
        hue(style.fill),
        { a, flat: true, least: 110 },
      );
      return;
    }
    const path = outline(e);
    if (!path) return inside(e, m, a);
    const scale = Math.hypot(m.a, m.b),
      limb = e.tagName === "path" && e.parentElement?.classList.contains("limb"),
      // Two colours of the style sheet for sprites only: to fill what the sketch leaves hollow, to swell what is a line there.
      solid = style.getPropertyValue("--solid"),
      tube = style.getPropertyValue("--tube"),
      stroked = style.stroke !== "none",
      // A line without a word about its inside is black there, and shows nothing.
      filled = !!solid || (style.fill !== "none" && !style.fill.startsWith("url") && !(stroked && style.fill === "rgb(0, 0, 0)")),
      swollen = limb || !!tube;
    // A limb is drawn twice, its outline first: here the edge does it.
    if (limb && e === e.parentElement!.firstElementChild) return;
    if (filled) {
      const c = hue(solid || style.fill);
      stamp(m, () => cut.fill(path), c, { a, flat: a < 1, edge: stroked ? mix(mix(hue(style.stroke), c, 0.16), EDGE, 0.12) : undefined });
    }
    if (stroked && (!filled || swollen)) {
      const wide = parseFloat(style.strokeWidth) + (swollen ? 1.6 : 0),
        c = hue(tube || style.stroke);
      stamp(
        m,
        () => {
          cut.lineWidth = Math.max(1.1 / scale, wide);
          cut.lineCap = style.strokeLinecap as CanvasLineCap;
          cut.lineJoin = style.strokeLinejoin as CanvasLineJoin;
          cut.stroke(path);
        },
        c,
        { a, flat: !swollen, least: wide * scale < 2.4 ? 84 : 120, edge: swollen ? mix([12, 14, 30], c, 0.16) : undefined },
      );
    }
  };
  const inside = (e: Element, m: DOMMatrix, a: number) => {
    for (const child of e.children) {
      let to = m;
      const list = (child as SVGGraphicsElement).transform?.baseVal;
      for (let i = 0; i < (list?.numberOfItems ?? 0); i++) to = to.multiply(DOMMatrix.fromMatrix(list.getItem(i).matrix));
      walk(child, to, a);
    }
  };
  inside(root, base, 1);
  if (brush.finish) for (let i = 0; i < data.length; i += 4) data.set(brush.finish([data[i]!, data[i + 1]!, data[i + 2]!]), i);
  pen.putImageData(image, 0, 0);
  return { c: out, x: -left, y: -top };
};

