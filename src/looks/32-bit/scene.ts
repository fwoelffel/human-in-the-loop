/**
 * The game in 32 bits, in two dimensions: the same state as the sketch, in sprites. The characters are the sketch's own
 * drawings, taken in the pose it holds and turned into pixels by sprite.ts, once per pose. The backdrop is scenery.ts's.
 * `draw` depends on what it is given and nothing else: its sparks come from the ticks of the run.
 */
import { BUG, COFFEE, COST, MOVED, SIGHT, SPRINT, bugX, settled, speed, turned } from "../../rules.ts";
import { CREW, art, chip, perks, sign } from "../../art.ts";
import { canvasOf, css, hex, mix, some, type Rgb, type Sprite } from "../pixels.ts";
import type { Look, View } from "../view.ts";
import { makeScenery, type Scenery } from "./scenery.ts";
import { bake, bayer8, letter, ramp, shadowOf } from "./sprite.ts";

const INK: Rgb = [16, 16, 40],
  WHITE: Rgb = [255, 255, 255],
  STEP = 4, // degrees between two poses of a lean
  MONO = "ui-monospace, SF Mono, Menlo, Consolas, monospace";

/** `live` is the sketch, posed by the game; `bench` an SVG of its own, where the other drawings are laid to be cut. */
export function make32bit(canvas: HTMLCanvasElement, live: SVGSVGElement, bench: SVGSVGElement): Look {
  const g = canvas.getContext("2d", { alpha: false })!,
    back = canvasOf(1, 1),
    far = back.getContext("2d")!;
  let sprites = new Map<string, Sprite>(),
    scenery: Scenery,
    made = "",
    k = 1; // pixels in a unit
  const sprite = (key: string, make: () => Sprite) => {
    let known = sprites.get(key);
    if (!known) sprites.set(key, (known = make()));
    return known;
  };
  const cut = (e: Element, [x, y, w, h]: [number, number, number, number], scale = k, turn = 0, flip = 1) =>
    bake(e, new DOMMatrix().scale(scale * flip, scale).rotate(turn), [(flip < 0 ? -x - w : x) * scale, y * scale, w * scale, h * scale]);
  const drawn = (key: string, markup: () => string, box: [number, number, number, number], pick: (e: Element) => Element = (e) => e) =>
    sprite(key, () => {
      bench.innerHTML = markup();
      const done = cut(pick(bench), box);
      bench.replaceChildren();
      return done;
    });

  const draw = (v: View) => {
    const { s, course, W, H, cam, calm, dark, bot } = v,
      [w, h] = [canvas.width, canvas.height],
      ground = Math.round((H - v.under) * (h / H)),
      family = getComputedStyle(canvas).fontFamily,
      now = `${w} ${h} ${W} ${dark}`;
    if (made !== now) {
      made = now;
      k = w / W;
      sprites = new Map();
      scenery = makeScenery(w, h, ground, k, dark, family);
      back.width = w;
      back.height = scenery.shore;
    }
    g.imageSmoothingEnabled = false; // forgotten each time the canvas changes size
    const { shore, wide, layers, look } = scenery,
      tick = calm ? 0 : s.n,
      left = Math.round(cam * k),
      end = cam + W + 40;
    // The course slides by whole pixels, all of it together; what moves by itself is rounded in the window.
    const at = (x: number) => Math.round(x * k) - left,
      on = (x: number) => Math.round((x - cam) * k),
      up = (y: number) => ground - Math.round(y * k);
    const fill = (c: string, x: number, y: number, fw: number, fh: number) => {
      g.fillStyle = c;
      g.fillRect(x, y, fw, fh);
    };
    const blit = ({ c, x, y }: Sprite, px: number, py: number) => g.drawImage(c, px - x, py - y);
    const word = (text: string, px: number, py: number, c: Rgb, o: { size?: number; edge?: Rgb | null; flip?: boolean } = {}) => {
      const size = Math.max(9, Math.round((o.size ?? 13) * k)),
        one = sprite(`word ${text} ${size} ${c} ${o.edge} ${o.flip}`, () => letter(text, size, c, family, o.edge === null ? undefined : (o.edge ?? INK), o.flip));
      blit(one, px, py);
      return one.c.width;
    };
    /** Half-clear the way of the time: one pixel in two. */
    const mesh = (key: string, mw: number, mh: number, c: Rgb, cover: (x: number, y: number) => number) =>
      sprite(key, () => {
        const out = canvasOf(mw, mh),
          pen = out.getContext("2d")!;
        pen.fillStyle = css(c);
        for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) if (bayer8(x, y) < cover(x, y)) pen.fillRect(x, y, 1, 1);
        return { c: out, x: 0, y: 0 };
      });
    const glow = (px: number, py: number, r: number, c: Rgb) => {
      const one = sprite(`glow ${r} ${c}`, () => {
        const out = canvasOf(r * 2, r * 2),
          pen = out.getContext("2d")!;
        for (let y = 0; y < r * 2; y++)
          for (let x = 0; x < r * 2; x++) {
            const a = Math.floor((1 - Math.hypot(x - r + 0.5, y - r + 0.5) / r) * 7 + bayer8(x, y) * 0.8);
            if (a <= 0) continue;
            pen.fillStyle = `rgb(${c.join(" ")} / ${a * 0.07})`;
            pen.fillRect(x, y, 1, 1);
          }
        return { c: out, x: r, y: r };
      });
      g.globalCompositeOperation = "lighter";
      blit(one, px, py);
      g.globalCompositeOperation = "source-over";
    };

    // Behind: the sky, then each layer at its own pace.
    far.drawImage(scenery.sky, 0, 0);
    for (const { c, y, pace, drift } of layers) {
      const slid = Math.floor(left * pace + ((drift ?? 0) * tick) / 120) % wide;
      for (let x = -slid; x < w; x += wide) far.drawImage(c, x, y);
    }
    g.drawImage(back, 0, 0);
    // The water, line by line: the city upside down, rippling, then the glints, faster as they come closer.
    for (let y = 0; y < h - shore; y++) {
      const wave = Math.round(Math.sin(y * 0.55 + tick / 16) * (0.6 + y * 0.035) + Math.sin(y * 0.19 - tick / 23) * 1.2),
        from = Math.max(0, shore - 1 - Math.floor(y * 1.25));
      g.drawImage(back, 0, from, w, 1, wave, shore + y, w, 1);
      if (wave) g.drawImage(back, wave > 0 ? 0 : w - 4, from, 4, 1, wave > 0 ? 0 : w - 4, shore + y, 4, 1);
    }
    g.drawImage(scenery.tint, 0, 0, 1, h - shore, 0, shore, w, h - shore);
    const glint = scenery.glints[Math.floor(tick / 14) % 2]!;
    for (let y = 1; y < h - shore; y++) {
      const slid = Math.floor(left * (0.28 + (y / (34 * k)) * 0.72) + y * 37) % 512;
      for (let x = -slid; x < w; x += 512) g.drawImage(glint, 0, y, 512, 1, x, shore + y, 512, 1);
    }

    // The pier, cut open where a conflict is.
    const items = course.items.filter((i) => i.x + i.w + 40 > cam && i.x - MOVED < end),
      holes = items.filter((i) => i.kind === "conflict"),
      open = (x: number, margin = 0) => holes.some((i) => x > i.x - margin && x < i.x + i.w + margin);
    const strip = (unit: number, back: number, one: (x: number, i: number) => void) => {
      for (let i = Math.floor((cam - back) / unit); i * unit < end; i++) one(i * unit, i);
    };
    strip(96, 20, (x) => {
      if (open(x + 6, 14)) return;
      const [px, foot] = [at(x), ground + 20];
      g.drawImage(scenery.pile, px, foot);
      g.globalAlpha = 0.3;
      g.save();
      g.scale(1, -1);
      g.drawImage(scenery.pile, px + Math.round(Math.sin(tick / 20 + x)), -foot - 118);
      g.restore();
      g.globalAlpha = 1;
      fill(css(hex(look.spark)), px - 3 + (Math.floor(tick / 24 + x) % 2), foot + 58, 18, 1);
    });
    const spans: [number, number][] = [];
    let start = cam - 60;
    for (const { x, w: gap } of holes) {
      spans.push([start, x]);
      start = x + gap;
    }
    spans.push([start, end]);
    for (const [a, b] of spans) {
      if (b <= a) continue;
      g.save();
      g.beginPath();
      g.rect(at(a), 0, at(b) - at(a), h);
      g.clip();
      strip(32, 40, (x) => g.drawImage(scenery.rail, at(x), ground - 23));
      strip(384, 40, (x) => {
        if (open(x + 8, 16)) return;
        g.drawImage(scenery.lamp, at(x), ground - 100);
        if (dark) glow(at(x) + 8, ground - 92, 34, [255, 190, 96]);
      });
      strip(48, 50, (x) => g.drawImage(scenery.deck, at(x), ground - 5));
      g.restore();
      // Broken ends, facing the hole.
      const broken = ramp(mix(hex(look.wood), [190, 50, 40], 0.35));
      for (const [x, side] of [
        [a, 1],
        [b, -1],
      ] as const)
        if (x > cam - 20 && x < end)
          for (let y = 0; y < 21; y++) {
            const long = 1 + Math.floor(some(y + x) * 4);
            fill(css(broken[y < 7 ? 4 : 1]!), side > 0 ? at(x) : at(x) - long, ground - 5 + y, long, 1);
          }
    }
    for (const { x, w: gap } of holes) {
      const [a, b] = [at(x), at(x + gap)],
        red = mesh("pit", 8, 96, [226, 44, 32], (_, y) => 0.7 - y / 120);
      for (let px = a; px < b; px += 8) g.drawImage(red.c, 0, 0, Math.min(8, b - px), 96, px, ground + 2, Math.min(8, b - px), 96);
      for (const [i, [text, c]] of (
        [
          ["<<< you", 0x6cf0b0],
          ["=====", 0xdfe4ee],
          [">>> main", 0xffa08c],
        ] as const
      ).entries())
        word(text, Math.round((a + b) / 2), ground + Math.round((15 + i * 14) * k), hex(c), { size: 12 });
    }

    // Where a PR is taken, the world shows the code it is made of.
    for (const { x, y, text, kind, left } of v.lit) {
      const c = hex(left > 0.86 ? 0xffffff : kind === "it" ? 0x8fc4ff : kind === "bad" ? 0xff8a70 : 0x7dffbe),
        [top, low] = [up(y), up(y - 16)];
      for (let j = 0; j < text.length; j++) {
        if (text[j] === " ") continue;
        const [a, b] = [at(x + j * 8), at(x + j * 8 + 8)];
        g.globalAlpha = Math.min(0.62, left);
        fill("#0a0e2c", a, top, b - a, low - top);
        g.globalAlpha = Math.min(1, left * 1.7);
        blit(sprite(`code ${text[j]} ${c}`, () => letter(text[j]!, Math.round(12 * k), c, MONO)), (a + b) >> 1, (top + low) >> 1);
      }
    }
    g.globalAlpha = 1;

    // The end of a sprint: a chequered board and a dotted line up to the sky.
    for (let i = Math.max(1, Math.floor(cam / SPRINT)); i * SPRINT < end; i++) {
      const x = at(i * SPRINT);
      for (let y = 0; y < 12; y++) for (const d of [0, 1, 2]) fill((d + (y >> 1)) % 2 ? "#14142c" : "#fff", x + d * 3 - 4, ground - 5 + y, 3, 1);
      for (let y = ground - 8; y > 0; y -= 9) {
        fill(css(INK), x, y - 5, 3, 6);
        fill(css(hex(look.star)), x, y - 5, 2, 5);
      }
      const text = `Sprint ${i + 1}`,
        y = up(150),
        long = sprite(`word ${text} ${Math.max(9, Math.round(14 * k))} ${WHITE} undefined undefined`, () => letter(text, Math.max(9, Math.round(14 * k)), WHITE, family, INK)).c.width + 8,
        cloth = ramp([64, 84, 190]);
      for (let c = 0; c < long; c++) {
        const wave = Math.round(Math.sin(c / 9 - tick / 14) * 1.4 * Math.min(1, c / 14));
        fill(css(INK), x + 2 + c, y - 11 + wave, 1, 22);
        fill(css(cloth[2 + (Math.sin(c / 9 - tick / 14 + 1) > 0.3 ? 1 : 0)]!), x + 2 + c, y - 10 + wave, 1, 20);
      }
      word(text, x + 2 + Math.round(long / 2), y, WHITE, { size: 14 });
    }

    const shadow = (px: number, x: number, r: number, y = 0) => {
      const size = Math.max(3, Math.round(r * k * Math.max(0.4, 1 - y / 220)));
      if (!open(x)) blit(mesh(`shadow ${size}`, size * 2, 5, INK, (a, b) => (Math.hypot((a - size + 0.5) / size, (b - 2) / 2.6) < 1 ? 0.62 : 0)), px - size, ground - 1);
    };
    /** Flames are the end of a sprite, stretched and turned over from one beat to the next. */
    const burning = (one: Sprite, px: number, py: number, seam: number, rising: boolean) => {
      const beat = Math.floor(tick / 5),
        cutAt = one.y + Math.round(seam * k),
        tall = rising ? cutAt : one.c.height - cutAt,
        long = Math.round(tall * (0.78 + some(beat) * 0.34)),
        [x, y] = [px - one.x, py - one.y];
      g.drawImage(one.c, 0, rising ? cutAt : 0, one.c.width, one.c.height - tall, x, rising ? y + cutAt : y, one.c.width, one.c.height - tall);
      g.drawImage(one.c, 0, rising ? 0 : cutAt, one.c.width, tall, x, rising ? y + cutAt - long : y + cutAt, one.c.width, long);
    };

    const bug = (spot: number) => {
      const x = bugX(spot, s.n),
        flip = Math.cos(s.n / 22 + spot) < 0,
        step = Math.floor((((s.n / 3) % (Math.PI * 2)) / (Math.PI * 2)) * 8),
        one = sprite(`bug ${Math.floor(spot) % 2} ${step} ${flip}`, () => {
          const e = live.querySelector(`[data-bug="${spot}"]`);
          return e ? cut(e, [-6, -24, 36, 27], k, 0, flip ? -1 : 1) : shadowOf({ c: canvasOf(1, 1), x: 0, y: 0 }, "#000");
        });
      shadow(on(x + 9), x + 9, 12);
      blit(one, on(flip ? x + BUG : x), ground + 1);
    };
    /** A calendar event hanging from the sky. */
    const event = (x: number, wide: number, b: number, title: string, c: number) => {
      const t = ramp(hex(c)),
        [a, z, low] = [at(x), at(x + wide), up(b)],
        lw = z - a;
      if (low < 0) return;
      fill(css(INK), a - 1, 0, lw + 2, low + 1);
      fill(css(t[2]!), a, 0, lw, low);
      const hour = Math.round(22 * k);
      for (let y = low - Math.round(46 * k), i = 0; y > -hour; y -= hour, i++) {
        if (i % 2) fill(css(mix(t[2]!, t[3]!, 0.6)), a, y - hour, lw, hour);
        fill(css(t[1]!), a + 5, y, lw - 9, 1);
        fill(css(t[4]!), a + 5, y + 1, lw - 9, 1);
        // Other meetings, further up in the day.
        const busy = ramp(hex([0x5b8de0, 0x4cb88a, 0xe0709a, 0x9a78e0][i % 4]!)),
          bw = Math.round(lw * (0.3 + some(i + c) * 0.3)),
          bx = a + 9 + Math.round(some(i + 5) * (lw - bw - 18));
        if (some(i + c + 2) < 0.35) continue;
        fill(css(busy[0]!), bx, y - hour + 5, bw, hour - 8);
        fill(css(busy[2]!), bx, y - hour + 5, bw - 1, hour - 9);
        fill(css(busy[4]!), bx, y - hour + 5, bw - 1, 1);
        fill(css(busy[4]!), bx, y - hour + 5, 2, hour - 9);
      }
      fill(css(t[1]!), a, 0, 4, low);
      fill(css(t[4]!), a, 0, 1, low);
      fill(css(t[4]!), a + 4, 0, 1, low);
      fill(css(t[1]!), z - 3, 0, 3, low);
      fill(css(t[0]!), a, low - 3, lw, 3);
      fill(css(t[1]!), a, low - 4, lw, 1);
      blit(drawn(`guests ${title}`, () => sign(0, 0, 0, title), [-40, -50, 80, 48], (e) => e.lastElementChild!), Math.round((a + z) / 2) + 2, low);
    };

    for (const it of items) {
      const { x, w: wide, kind } = it;
      if (kind === "standup") event(x, wide, 92, "Stand-up", 0xf0a070);
      if (kind === "bug" || kind === "standup") bug(it.bug!);
      else if (kind === "meeting") {
        const p = it.twist ? settled(it, s.x) : 1,
          q = 1 - p;
        // Where it will land, hatched.
        if (it.twist)
          for (let y = -4; y < 7; y++)
            for (let px = at(x); px < at(x + wide); px++) if ((((px + left - y) % 10) + 10) % 10 < 5) fill(y > 0 ? "#e08a10" : "#ffc02e", px, ground + y, 1, 1);
        event(x + (it.twist === "move" ? MOVED * q : 0), it.twist === "extend" ? 80 + (wide - 80) * p : wide, 50 + (it.twist === "add" ? 400 * q * q : 0), "Meeting", 0xf2cd62);
      } else if (kind !== "conflict") {
        const one = drawn(kind, () => art[kind]({ ...it, x: 0 }, 0), [-4, -82, 62, 84]);
        shadow(at(x + wide / 2), x + wide / 2, wide * 0.62);
        if (kind !== "prod") blit(one, at(x), ground + 1);
        else {
          burning(one, at(x), ground + 1, -60, true);
          glow(at(x + 11), up(68), 26, [255, 120, 40]);
        }
      }
    }

    if (v.crew) {
      const { kind, x, y } = v.crew,
        one = drawn(kind, () => CREW[kind], [-46, -62, 92, 84]);
      shadow(on(x), x, 20, 60);
      if (kind === "exec") burning(one, on(x), up(y), 8, false);
      else blit(one, on(x), up(y));
      if (kind === "vibe") glow(on(x - 25), up(y + 42), 16, [255, 214, 90]);
    }

    course.prs.forEach((p, i) => {
      if (p.x + p.w + 60 < cam || p.x > end) return;
      const [x, y] = [at(p.x + p.w / 2), up(p.y + p.h / 2)],
        taken = v.taken.get(i),
        float = calm ? 0 : Math.round(Math.sin(s.n / 15 + i) * 1.5);
      if (!taken) {
        const fake = p.perk === "fake" || turned(p, s);
        if (fake || !p.perk) {
          const many = !fake && p.n > 1;
          blit(drawn(`chip ${fake} ${many}`, () => chip(many ? p.n : 1, fake), [-42, -26, 84, 48]), x + (fake && Math.floor(tick / 9) % 7 === 0 ? 1 : 0), y + float);
          if (fake) glow(x + Math.round(20 * k), y - Math.round(12 * k), 10 + (Math.floor(tick / 10) % 3) * 2, [255, 220, 100]);
          return;
        }
        const perk = p.perk,
          one = drawn(perk, () => `<g transform="translate(-12 -9)">${perks[perk].art}</g>`, [-24, -32, 50, 54]);
        if (perk !== "tokens") return blit(one, x, y + float);
        // A coin that turns: the same picture, squeezed.
        const thin = Math.max(0.16, Math.abs(Math.cos(tick / 26))),
          cw = Math.round(one.c.width * thin);
        g.drawImage(one.c, x - Math.round(one.x * thin), y - one.y + float, cw, one.c.height);
        return;
      }
      const age = (s.n - taken.n) / 60;
      if (taken.said) word(taken.said, x, y - Math.round((30 + Math.min(1, age) * 6) * k), taken.bad ? [255, 160, 144] : WHITE, { size: 14 });
      if (calm || age > 1) return;
      const c: Rgb = taken.bad ? [255, 80, 60] : taken.ai ? [96, 170, 255] : p.perk ? [255, 206, 80] : [90, 240, 160];
      if (age < 0.25) glow(x, y, Math.round(26 + age * 60), c);
      for (let j = 0; j < 14; j++) {
        const a = (j / 14) * Math.PI * 2 + i,
          far = (18 + some(j + i) * 46) * k * (1 - (1 - age) ** 3),
          [px, py] = [Math.round(x + Math.cos(a) * far), Math.round(y + Math.sin(a) * far + age * age * 26)],
          arm = Math.round((1 - age) * (2 + some(j) * 2));
        fill(css(c), px - arm, py, arm * 2 + 1, 1);
        fill(css(c), px, py - arm, 1, arm * 2 + 1);
        fill("#fff", px, py, 1, 1);
      }
    });

    // Trails: beads for the hand, a streak of light for the AI.
    g.globalCompositeOperation = "lighter";
    for (let i = 1; i < v.trail.length; i++) {
      const [a, b] = [v.trail[i - 1]!, v.trail[i]!],
        age = Math.max(0, Math.min(1, (b[0] - cam) / 125)),
        x = on(a[0]);
      if (a[2] !== b[2] || !b[2]) continue;
      const r = Math.round(7 * k * age);
      g.globalAlpha = age * 0.5;
      fill("#2a62e0", x, up(-b[1]) - r, Math.max(1, on(b[0]) - x), r * 2);
      fill("#9fd0ff", x, up(-b[1]) - (r >> 1), Math.max(1, on(b[0]) - x), r);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const bead = css(ramp([42, 170, 116])[dark ? 3 : 1]!);
    let next = -Infinity;
    for (const [x, y, ai] of v.trail) {
      if (ai || x < next) continue;
      next = x + 7;
      const size = 1 + Math.round(((x - cam) / 125) * 1.4);
      fill(bead, at(x), up(-y), size + 1, size);
    }

    // The player, in the pose the sketch holds, one sprite for each.
    const cool = s.ai && !s.dead,
      scared = !cool && (s.lead < 30 || s.tokens < COST),
      stride = (((s.x / 13) % (Math.PI * 2)) / (Math.PI * 2)) * 12,
      pose = v.idle ? "idle" : s.ground ? `run ${Math.floor(stride)}` : s.ai ? `leap ${s.vy > 0}` : "hop",
      lean = Math.round(v.lean / STEP) * STEP,
      hero = sprite(`hero ${pose} ${lean} ${scared} ${!!s.dead} ${!s.dead && s.n % 400 > 388}`, () => cut(live.querySelector('[data-k="hero"]')!, [-64, -64, 124, 90], k, lean)),
      [hx, hy] = [on(s.x), up(s.y) + 1];
    shadow(hx, s.x, 12, s.y);
    if (cool) {
      // What it leaves behind while the AI has the controls.
      const ghost = sprite(`ghost ${pose} ${lean}`, () => shadowOf(hero, "#3f86ff"));
      if (!calm)
        for (const j of [4, 3, 2, 1]) {
          const p = v.trail.findLast(([x, , ai]) => ai && x < s.x - j * 13);
          if (!p) continue;
          g.globalAlpha = 0.55 - j * 0.11;
          blit(ghost, on(p[0]), up(-p[1] - 14) + 1);
        }
      g.globalAlpha = 1;
      glow(hx, hy - Math.round(20 * k), Math.round(44 * k), [70, 130, 255]);
    }
    // The robot, redder and bigger as it gains.
    const m = Math.round(bot.m * 14) / 14,
      size = (0.8 + m * 0.9) * k,
      robot = sprite(`robot ${m} ${bot.fed}`, () => cut(live.querySelector('[data-k="robot"]')!, [-26, -48, 82, 64], size)),
      grown = (bot.k * k) / size,
      swell = grown > 1.05 ? grown : 1; // when it swallows a coin
    shadow(on(bot.x), bot.x, 16 * bot.k, 30);
    g.drawImage(robot.c, on(bot.x) - Math.round(robot.x * swell), up(bot.y) - Math.round(robot.y * swell), Math.round(robot.c.width * swell), Math.round(robot.c.height * swell));
    blit(hero, hx, hy);
    for (const c of v.coins) {
      const r = Math.max(2, Math.round(5 * c.k * k)),
        thin = Math.max(1, Math.round(r * Math.abs(Math.cos(c.a)))),
        [x, y] = [on(c.x), up(c.y)];
      fill("#5a3208", x - thin - 1, y - r + 1, thin * 2 + 2, r * 2 - 2);
      fill("#5a3208", x - thin, y - r, thin * 2, r * 2);
      fill("#ffc93c", x - thin, y - r + 1, thin * 2, r * 2 - 2);
      fill("#fff3b0", x - thin, y - r + 1, 1, r * 2 - 3);
      if (thin > 2) fill("#3d63c9", x - 1, y - r + 2, 2, r * 2 - 4);
    }

    // The gauge: tokens, and the coffee left above them.
    const full = Math.round(30 * k),
      [bx, by] = [hx - Math.round(15 * k), hy - Math.round(61 * k)],
      bars = ramp(s.tokens < COST ? [232, 66, 44] : [58, 128, 240]),
      left2 = Math.round((Math.max(0, s.tokens) / 100) * full);
    fill(css(INK), bx - 2, by - 2, full + 4, 9);
    fill("#fff", bx - 1, by - 1, full + 2, 7);
    fill("#2a2c4c", bx, by, full, 5);
    fill(css(bars[2]!), bx, by, left2, 5);
    fill(css(bars[4]!), bx, by, left2, 2);
    fill(css(bars[1]!), bx, by + 4, left2, 1);
    if (s.slow) {
      const cup = Math.round((s.slow / COFFEE) * full);
      fill(css(INK), bx - 2, by - 7, full + 4, 5);
      fill("#c8854a", bx, by - 6, cup, 3);
      fill("#f0bd84", bx, by - 6, cup, 1);
    }
    if (s.guard)
      for (const [c, d] of [
        [css(INK), 1],
        ["#4cf0a0", 0],
      ] as const)
        for (let i = 0; i < 9; i++) fill(c, bx + full + 5 + i - d, by + (i < 3 ? 2 + i : 6 - i + 1) - d, 2 + d * 2, 2 + d * 2);

    if (v.crew) {
      const { text, x, y } = v.crew,
        one = sprite(`said ${text}`, () => letter(text, Math.max(9, Math.round(13 * k)), INK, family)),
        [bw, bh] = [one.c.width + 8, one.c.height + 1],
        cx = on(x - 40),
        cy = Math.max(Math.ceil(bh / 2) + 3, up(y + 75)),
        [l, t] = [cx - (bw >> 1), cy - (bh >> 1)];
      fill(css(INK), l + 2, t - 1, bw - 4, bh + 2);
      fill(css(INK), l - 1, t + 2, bw + 2, bh - 4);
      fill(css(INK), l, t, bw, bh);
      fill("#fff", l + 2, t, bw - 4, bh);
      fill("#fff", l, t + 2, bw, bh - 4);
      fill("#fff", l + 1, t + 1, bw - 2, bh - 2);
      fill("#c4d2ea", l + 2, t + bh - 2, bw - 4, 1);
      for (let i = 0; i < 6; i++) {
        fill(css(INK), l + bw - 20 + i, t + bh + i, 9 - i, 1);
        fill("#fff", l + bw - 19 + i, t + bh - 1 + i, Math.max(0, 7 - i), 1);
      }
      blit(one, cx, cy);
    }

    // Pages all over what lies ahead.
    const wall = on(s.x + speed(s.x) * SIGHT);
    if (s.fog && wall < w) {
      const page = sprite("pages", () => {
        const c = canvasOf(104, 132),
          pen = c.getContext("2d")!;
        const dab = (colour: string, x: number, y: number, dw: number, dh: number) => {
          pen.fillStyle = colour;
          pen.fillRect(x, y, dw, dh);
        };
        dab("#8f94b4", 0, 0, 104, 132);
        dab("#fbf9ee", 0, 0, 101, 129);
        dab("#fff", 0, 0, 101, 1);
        dab("#dcd8c6", 98, 0, 3, 129);
        dab("#d8442f", 8, 8, 40, 5);
        for (let i = 0; i < 15; i++) dab(i % 5 === 4 ? "#7f9fd8" : "#a9adc0", 8, 20 + i * 7, 34 + Math.floor(some(i) * 50), 2);
        return { c, x: 0, y: 0 };
      });
      g.save();
      g.beginPath();
      g.rect(wall, 0, w - wall, h);
      g.clip();
      for (let i = Math.floor((left + wall) / 104); i * 104 - left < w; i++) for (let y = -((i * 41) % 132) - 132; y < h; y += 132) g.drawImage(page.c, i * 104 - left, y);
      g.restore();
      const edge = mesh("fog edge", 14, h, INK, (x) => x / 26);
      g.drawImage(edge.c, wall - 14, 0);
    }
    // The red of the end, through a mesh.
    const near = Math.max(0, bot.m - 0.45) / 0.55;
    if (near) {
      const step = Math.ceil(near * 6);
      g.drawImage(mesh(`danger ${step}`, 150 * k, h, [220, 30, 24], (x) => (step / 6) * 0.75 * (1 - x / (150 * k)) ** 1.5).c, 0, 0);
    }
  };
  return {
    draw,
    forget: () => (made = ""),
  };
}
