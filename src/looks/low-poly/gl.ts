/**
 * A small console from 1996, on WebGL: flat-lit polygons drawn on a coarse grid, corners snapped to its pixels,
 * textures bent by the lack of perspective correction, 15-bit colours and their dithering.
 * It knows nothing of the game: the models are in poly.ts.
 *
 * x goes right, y up from the ground line, z towards the eye. The plane z = 0 lands exactly where the rules
 * (and the sketch) put it, whatever the depth around it.
 */
export type P = [number, number, number];
/** `glow`: neither lit nor in the haze. `a`: under 1, see-through; 0, added to what is behind. */
export interface Paint {
  glow?: boolean;
  a?: number;
  mode?: number;
  uv?: [number, number][];
  /** Colour of the last corners, for a gradient. */ to?: number;
  /** The last corners are clear. */ fade?: boolean;
}
export const GRAIN = 0,
  WINDOWS = 2,
  TILES = 3,
  PAGES = 4,
  FLAT = 5;
const TEXT = 1;
const EYE = 260, // from the eye to the plane of the game
  HORIZON = 100, // the height of the eye
  SIZE = 10, // numbers per corner
  SUN: P = [-0.42, 0.7, 0.58];

const VERTEX = `#version 300 es
layout(location=0) in vec3 at; layout(location=1) in vec4 ink; layout(location=2) in vec3 tex;
uniform vec4 view; uniform vec2 res; uniform bool snap;
out vec4 c; out vec2 uv; out float far; flat out int mode;
void main() {
  float k = ${EYE}. / (${EYE}. - at.z);
  vec2 p = vec2(view.x * .5 + (at.x - view.x * .5) * k, view.z + ${HORIZON}. + (at.y - ${HORIZON}.) * k) / view.xy * res;
  if (snap) p = floor(p + .5);
  // w stays at 1: the textures are not corrected, as on the hardware.
  gl_Position = vec4(p / res * 2. - 1., 1. - k, 1.);
  c = ink; uv = tex.xy; mode = int(tex.z);
  far = clamp((-at.z - 90.) / 900., 0., .8);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec4 c; in vec2 uv; in float far; flat in int mode;
uniform sampler2D letters; uniform vec3 haze, lamp; uniform float lit;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(mod(p, 911.), vec2(12.9898, 78.233))) * 43758.5453); }
const float BAYER[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
void main() {
  vec3 k = c.rgb;
  float fog = c.a == 1. && (mode == 0 || mode == 2) ? far : 0.; // what glows shines through the haze
  if (mode == 0) k *= .93 + .1 * hash(floor(uv * .5));
  else if (mode == 1) { vec4 t = texture(letters, uv); if (t.a < .5) discard; k *= t.rgb; }
  else if (mode == 2) {
    vec2 g = floor(fract(uv) * 6.);
    if (g.x > 0. && g.x < 5. && g.y > 0. && g.y < 4.) {
      bool on = hash(floor(uv)) < lit;
      k = on ? mix(k, lamp, .7) : k * .74;
      if (on) fog *= .6;
    }
  } else if (mode == 3) {
    vec2 g = floor(fract(uv) * 16.);
    k *= g.x < 1. || g.y < 1. ? .74 : .92 + .12 * hash(floor(uv * 16.));
  } else if (mode == 4) {
    vec2 g = mod(floor(uv), vec2(90., 12.));
    if (g.y > 7. && g.x > 6. && g.x < 50. + 38. * hash(floor(uv / vec2(90., 12.)))) k *= .62;
  }
  k = mix(k, haze, fog);
  ivec2 q = ivec2(gl_FragCoord.xy) & 3;
  o = vec4(floor(k * 31. + (BAYER[q.y * 4 + q.x] + .5) / 16.) / 31., c.a);
}`;

const rgb = (c: number): P => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
/** From one colour to another. */
export const mix = (a: number, b: number, t: number) => {
  const [p, q] = [rgb(a), rgb(b)];
  return p.reduce((n, v, i) => n * 256 + Math.round((v + (q[i]! - v) * t) * 255), 0);
};

/** The console plugged into a canvas, or nothing where WebGL is missing. */
export function makeGl(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl || gl.isContextLost()) return;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [i, size, from] of [
    [0, 3, 0],
    [1, 4, 3],
    [2, 3, 7],
  ] as const) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, SIZE * 4, from * 4);
  }
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const [uView, uRes, uSnap, uHaze, uLamp, uLit] = ["view", "res", "snap", "haze", "lamp", "lit"].map(uniform);

  // The letters, cut out without smoothing, one sentence after the other in a sheet that starts over when full.
  const sheet = document.createElement("canvas");
  sheet.width = 1024;
  sheet.height = 512;
  const pen = sheet.getContext("2d", { willReadFrequently: true })!;
  let words = new Map<string, [number, number, number, number]>(),
    nextX = 0,
    nextY = 0,
    fresh = true;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  const forget = () => {
    words = new Map();
    nextX = nextY = 0;
    pen.clearRect(0, 0, sheet.width, sheet.height);
  };
  const word = (text: string, size: number, edge: boolean, mono = false) => {
    const key = `${size}${edge}${mono}${text}`,
      known = words.get(key);
    if (known) return known;
    pen.font = `800 ${size}px ${mono ? "ui-monospace, SF Mono, Menlo, Consolas, monospace" : getComputedStyle(canvas).fontFamily}`;
    const w = Math.ceil(pen.measureText(text).width) + 6,
      h = Math.ceil(size * 1.3) + 4;
    if (nextX + w > sheet.width) {
      nextX = 0;
      nextY += 40;
    }
    if (nextY + h > sheet.height) forget();
    const spot: [number, number, number, number] = [nextX, nextY, w, h];
    pen.textBaseline = "middle";
    pen.lineJoin = "round";
    if (edge) {
      pen.strokeStyle = "#0b0f1a";
      pen.lineWidth = 3;
      pen.strokeText(text, nextX + 3, nextY + h / 2);
    }
    pen.fillStyle = "#fff";
    pen.fillText(text, nextX + 3, nextY + h / 2);
    const image = pen.getImageData(...spot);
    for (let i = 3; i < image.data.length; i += 4) image.data[i] = image.data[i]! > 110 ? 255 : 0;
    pen.putImageData(image, nextX, nextY);
    nextX += w;
    fresh = true;
    words.set(key, spot);
    return spot;
  };

  let W = 1,
    H = 1,
    under = 1, // from the bottom of the view to the ground line
    cam = 0;
  let solids: number[] = [],
    veils: number[] = [];
  // Where the model being drawn stands: three rows of a matrix.
  let m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  const put = ([x, y, z]: P): P => [
    m[0]! * x + m[1]! * y + m[2]! * z + m[3]!,
    m[4]! * x + m[5]! * y + m[6]! * z + m[7]!,
    m[8]! * x + m[9]! * y + m[10]! * z + m[11]!,
  ];

  /** Draws `model` around a point, leaning (`roll`), turned towards the eye (`turn`) and scaled. */
  const within = (x: number, y: number, z: number, model: () => void, o: { turn?: number; roll?: number; k?: number | P } = {}) => {
    const old = m,
      [ct, st, cr, sr] = [Math.cos(o.turn ?? 0), Math.sin(o.turn ?? 0), Math.cos(o.roll ?? 0), Math.sin(o.roll ?? 0)],
      [kx, ky, kz] = typeof o.k === "object" ? o.k : [o.k ?? 1, o.k ?? 1, o.k ?? 1];
    const by = [cr * ct * kx, -sr * ky, -cr * st * kz, x, sr * ct * kx, cr * ky, -sr * st * kz, y, st * kx, 0, ct * kz, z];
    m = [0, 4, 8].flatMap((r) =>
      [0, 1, 2, 3].map((c) => old[r]! * by[c]! + old[r + 1]! * by[c + 4]! + old[r + 2]! * by[c + 8]! + (c === 3 ? old[r + 3]! : 0)),
    );
    model();
    m = old;
  };

  /** One flat face. Its light comes from the side away from `heart`, or facing the eye. */
  const face = (corners: P[], color: number, o: Paint = {}, heart?: P) => {
    const at = corners.map(put),
      n = at.length,
      mid = [0, 1, 2].map((i) => at.reduce((t, p) => t + p[i]!, 0) / n) as P;
    let light = 1;
    if (!o.glow) {
      let nx = 0,
        ny = 0,
        nz = 0;
      at.forEach((p, i) => {
        const q = at[(i + 1) % n]!;
        nx += (p[1] - q[1]) * (p[2] + q[2]);
        ny += (p[2] - q[2]) * (p[0] + q[0]);
        nz += (p[0] - q[0]) * (p[1] + q[1]);
      });
      const out = heart ? nx * (mid[0] - heart[0]) + ny * (mid[1] - heart[1]) + nz * (mid[2] - heart[2]) : nz,
        size = (Math.hypot(nx, ny, nz) || 1) * (out < 0 ? -1 : 1);
      light = 0.62 + 0.6 * Math.max(0, (nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) / size);
    }
    const a = o.a ?? 1,
      strength = a || 1,
      list = a < 1 ? veils : solids,
      mode = o.mode ?? (o.glow || a < 1 ? FLAT : GRAIN),
      shades = [rgb(color), rgb(o.to ?? color)].map((c, i) =>
        [...c.map((v) => Math.min(1, v * light) * strength), a].map((v) => (i && o.fade ? 0 : v)),
      );
    const corner = (i: number) => {
      const p = i < 0 ? mid : at[i]!,
        c = i < 0 || i >= n / 2 ? shades[1]! : shades[0]!,
        from = corners[Math.max(0, i)]!,
        uv = o.uv?.[Math.max(0, i)] ?? [from[0] + from[2], from[1] + from[2]];
      list.push(p[0] - cam, p[1], p[2], c[0]!, c[1]!, c[2]!, c[3]!, uv[0], uv[1], mode);
    };
    // Around the middle, so that a star keeps its hollows.
    if (n > 4) for (let i = 0; i < n; i++) [-1, i, (i + 1) % n].forEach(corner);
    else for (let i = 2; i < n; i++) [0, i - 1, i].forEach(corner);
  };

  /** A volume: rings of corners joined one to the next, closed at both ends. */
  const solid = (rings: P[][], color: number, o?: Paint) => {
    const all = rings.flat(),
      heart = put([0, 1, 2].map((i) => all.reduce((t, p) => t + p[i]!, 0) / all.length) as P);
    face(rings[0]!, color, o, heart);
    face(rings.at(-1)!, color, o, heart);
    for (let r = 1; r < rings.length; r++) {
      const [a, b] = [rings[r - 1]!, rings[r]!];
      a.forEach((p, i) => {
        const j = (i + 1) % a.length;
        face([p, a[j]!, b[j]!, b[i]!], color, o, heart);
      });
    }
  };
  /** A box, from its middle; `top` narrows it upwards. */
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, o?: Paint, top = 1) =>
    solid(
      [-1, 1].map((s) => {
        const [a, b] = [(w / 2) * (s > 0 ? top : 1), (d / 2) * (s > 0 ? top : 1)],
          up = y + (s * h) / 2;
        return [
          [x - a, up, z - b],
          [x + a, up, z - b],
          [x + a, up, z + b],
          [x - a, up, z + b],
        ] as P[];
      }),
      color,
      o,
    );
  /** A round thing, standing: [radius, height] from the bottom up. */
  const lathe = (profile: [number, number][], color: number, sides = 7, o?: Paint) =>
    solid(
      profile.map(([r, y]) =>
        Array.from({ length: sides }, (_, i): P => {
          const a = ((i + 0.5) / sides) * Math.PI * 2;
          return [Math.cos(a) * r, y, Math.sin(a) * r];
        }),
      ),
      color,
      o,
    );
  /** An outline given depth, its front edge cut at an angle. */
  const slab = (outline: [number, number][], back: number, front: number, color: number, o?: Paint, bevel = 0) => {
    const ring = (z: number, k: number) => outline.map(([x, y]): P => [x * k, y * k, z]);
    const wide = Math.max(...outline.map(([x]) => Math.abs(x)));
    solid(
      bevel
        ? [ring(back, 1), ring(front - bevel, 1), ring(front, 1 - bevel / wide)]
        : [ring(back, 1), ring(front, 1)],
      color,
      o,
    );
  };
  /** A stick from one point to another. */
  const stick = (a: P, b: P, r: number, color: number, r2 = r, o?: Paint) => {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      flat = Math.hypot(dx, dy) || 1,
      long = Math.hypot(flat, dz) || 1;
    // Two directions across the stick.
    const u: P = [-dy / flat, dx / flat, 0],
      v: P = [(-dx * dz) / (flat * long), (-dy * dz) / (flat * long), flat / long];
    const ring = (p: P, k: number) =>
      Array.from({ length: 5 }, (_, i): P => {
        const t = (i / 5) * Math.PI * 2,
          [c, s] = [Math.cos(t) * k, Math.sin(t) * k];
        return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s];
      });
    solid([ring(a, r), ring(b, r2)], color, o);
  };

  /** The point of depth z seen exactly over (x, y) of the game's plane. */
  const over = (x: number, y: number, z: number): P => {
    const k = EYE / (EYE - z),
      mx = cam + W / 2;
    return [mx + (x - mx) / k, HORIZON + (y - HORIZON) / k, z];
  };
  /** A flat rectangle of the screen, at a depth. */
  const pane = (x: number, y: number, w: number, h: number, z: number, color: number, o?: Paint) =>
    face([over(x, y, z), over(x, y + h, z), over(x + w, y + h, z), over(x + w, y, z)], color, { glow: true, ...o });
  /** Words facing the eye, on whole pixels. `back` draws them on a bubble, `flip` in a mirror. */
  const label = (text: string, x: number, y: number, z: number, color: number, o: { size?: number; back?: number; flip?: boolean; edge?: boolean; mono?: boolean; a?: number } = {}) => {
    const [sx, sy] = [canvas.width / W, canvas.height / H],
      [u, v, w, h] = word(text, Math.max(8, Math.round((o.size ?? 13) * sy)), o.edge ?? !o.back, o.mono),
      p = put([x, y, z]),
      k = EYE / (EYE - p[2]),
      px = Math.round((W / 2 + (p[0] - cam - W / 2) * k) * sx - w / 2) / sx,
      py = Math.round((HORIZON + (p[1] - HORIZON) * k + under) * sy - h / 2) / sy - under,
      old = m;
    m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
    if (o.back !== undefined) {
      pane(cam + px - 5, py - 2, w / sx + 10, h / sy + 4, p[2] - 0.6, 0x0b0f1a);
      pane(cam + px - 3, py, w / sx + 6, h / sy, p[2] - 0.3, o.back);
    }
    const [l, r] = (o.flip ? [u + w, u] : [u, u + w]).map((n) => n / sheet.width) as [number, number],
      [t, b] = [v / sheet.height, (v + h) / sheet.height];
    pane(cam + px, py, w / sx, h / sy, p[2], color, { mode: TEXT, a: o.a, uv: [[l, b], [l, t], [r, t], [r, b]] });
    m = old;
    return w / sx;
  };

  return {
    within,
    face,
    solid,
    box,
    lathe,
    slab,
    stick,
    pane,
    label,
    over,
    forget,
    /** Starts a picture: the size of the view, the height under the ground line, the left edge. */
    begin(w: number, h: number, below: number, left: number) {
      [W, H, under, cam] = [w, h, below, left];
      solids = [];
      veils = [];
    },
    /** Sends it to the screen. `lit` is the share of windows with a light on. */
    end(o: { haze: number; lamp: number; lit: number; snap: boolean }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform4f(uView!, W, H, under, 0);
      gl.uniform2f(uRes!, canvas.width, canvas.height);
      gl.uniform1i(uSnap!, o.snap ? 1 : 0);
      gl.uniform3f(uHaze!, ...rgb(o.haze));
      gl.uniform3f(uLamp!, ...rgb(o.lamp));
      gl.uniform1f(uLit!, o.lit);
      if (fresh) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      fresh = false;
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const list of [solids, veils]) {
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STREAM_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, list.length / SIZE);
        // What is see-through hides nothing behind it.
        gl.enable(gl.BLEND);
        gl.depthMask(false);
      }
      gl.disable(gl.BLEND);
    },
  };
}
export type Gl = NonNullable<ReturnType<typeof makeGl>>;
