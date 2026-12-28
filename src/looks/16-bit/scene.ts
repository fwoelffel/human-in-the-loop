/**
 * The game in 16 bits: the same state as the sketch, in sprites. The characters are the sketch's own drawings, taken in
 * the pose it holds and turned into pixels by sprite.ts, once per pose. The backdrop is scenery.ts's.
 * Nothing here is half-clear, turned or blown up: the machines of the time could not. One pixel in two does for shadows.
 * `draw` depends on what it is given and nothing else: its sparks come from the ticks of the run.
 */
import { BUG, COFFEE, COST, MOVED, SIGHT, SPRINT, bugX, settled, speed, turned } from "../../rules.ts";
import { CREW, art, chip, perks, sign } from "../../art.ts";
import { canvasOf, hex, some, type Rgb, type Sprite } from "../pixels.ts";
import type { Look, View } from "../view.ts";
import { makeScenery, type Layer, type Scenery } from "./scenery.ts";
import { bake, ghostOf, ink, letter, ramp } from "./sprite.ts";

const INK: Rgb = [16, 16, 40],
  WHITE: Rgb = [255, 255, 255],
  STEP = 15, // degrees between two poses of a lean
  CELL = 6; // the width of a character of code

/** `live` is the sketch, posed by the game; `bench` an SVG of its own, where the other drawings are laid to be cut. */
export function make16bit(canvas: HTMLCanvasElement, live: SVGSVGElement, bench: SVGSVGElement): Look {
  const g = canvas.getContext("2d", { alpha: false })!;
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
      now = `${w} ${h} ${W} ${dark}`;
    if (made !== now) {
      made = now;
      k = w / W;
      sprites = new Map();
      scenery = makeScenery(w, h, ground, dark);
    }
    g.imageSmoothingEnabled = false; // forgotten each time the canvas changes size
    const { shore, bank, wide, look } = scenery,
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
    const word = (text: string, px: number, py: number, c: Rgb, o: { edge?: Rgb | null; bold?: boolean } = {}) =>
      blit(
        sprite(`word ${text} ${c} ${o.edge} ${o.bold}`, () => letter(text, c, { bold: o.bold ?? true, edge: o.edge === null ? undefined : (o.edge ?? INK) })),
        px,
        py,
      );
    /** One pixel in two, or in four. */
    const mesh = (key: string, mw: number, mh: number, c: Rgb, cover: (x: number, y: number) => number) =>
      sprite(key, () => {
        const out = canvasOf(mw, mh),
          pen = out.getContext("2d")!;
        pen.fillStyle = ink(c);
        for (let y = 0; y < out.height; y++)
          for (let x = 0; x < out.width; x++) {
            const much = cover(x, y);
            if (much >= 1 || (much >= 0.5 && (x + y) & 1) || (much >= 0.25 && x & 1 && y & 1)) pen.fillRect(x, y, 1, 1);
          }
        return { c: out, x: 0, y: 0 };
      });
    /** A star of light, in four sizes. */
    const star = (px: number, py: number, r: number, c: string) => {
      for (let i = 0; i <= r; i++) {
        const arm = i === 0 ? r : i < r / 2 ? 1 : 0;
        fill(c, px - arm, py - i, arm * 2 + 1, 1);
        fill(c, px - arm, py + i, arm * 2 + 1, 1);
      }
      fill("#fff", px - (r > 1 ? 1 : 0), py, r > 1 ? 3 : 1, 1);
    };

    // Behind: the sky, each layer at its own pace, and the water row by row.
    const slide = ({ c, y, pace, drift }: Layer) => {
      const slid = Math.floor(left * pace + ((drift ?? 0) * tick) / 120) % wide;
      for (let x = -slid; x < w; x += wide) g.drawImage(c, x, y);
    };
    g.drawImage(scenery.sky, 0, 0);
    scenery.layers.forEach(slide);
    const water = scenery.water[Math.floor(tick / 16) % 2]!;
    for (let y = 0; y < ground - shore; y++) {
      const slid = Math.floor(left * (0.13 + (y / (bank - shore)) * 0.15) + y * 37) % 256;
      for (let x = -slid; x < w; x += 256) g.drawImage(water, 0, y, 256, 1, x, shore + y, 256, 1);
    }
    for (const [i, layer] of scenery.front.entries()) {
      slide(layer);
      // Waterfalls run down the hills, by steps of two rows.
      if (!i)
        for (let n = 0; n < 3; n++) {
          const x = ((((n * 256 + 150 - Math.floor(left * layer.pace)) % wide) + wide) % wide) - 20,
            from = bank + 4 + n * 3;
          g.drawImage(scenery.fall, 0, 8 - (Math.floor(tick / 6) % 4) * 2, 12, ground - from, x, from, 12, ground - from);
          fill(ink(hex(look.hill[3]!)), x - 1, from - 1, 14, 2);
          fill(ink(hex(look.hill[0]!)), x - 1, from + 1, 1, ground - from);
          fill(ink(hex(look.hill[0]!)), x + 12, from + 1, 1, ground - from);
        }
    }

    // The ground, cut open where a conflict is.
    const items = course.items.filter((i) => i.x + i.w + 40 > cam && i.x - MOVED < end),
      holes = items.filter((i) => i.kind === "conflict"),
      open = (x: number, margin = 0) => holes.some((i) => x > i.x - margin && x < i.x + i.w + margin);
    const spans: [number, number][] = [];
    let start = cam - 60;
    for (const { x, w: gap } of holes) {
      spans.push([start, x]);
      start = x + gap;
    }
    spans.push([start, end]);
    for (const [a, b] of spans) {
      if (b <= a) continue;
      const [l, r] = [Math.max(-32, at(a)), Math.min(w, at(b))];
      g.save();
      g.beginPath();
      g.rect(l, 0, r - l, h);
      g.clip();
      for (let x = -(((left % 32) + 32) % 32); x < w; x += 32) {
        g.drawImage(scenery.soil, x, ground);
        g.drawImage(scenery.grass, x, ground - 1);
      }
      g.restore();
      // The sides of the hole.
      for (const [x, side] of [
        [at(a), 0],
        [at(b), -1],
      ] as const) {
        fill(ink(INK), x + side, ground, 1, h - ground);
        fill(ink(ramp(hex(look.soil[side ? 1 : 0]!))[side ? 0 : 2]!), x + (side ? -3 : 1), ground + 9, 2, h - ground);
      }
      for (let i = Math.floor(a / 58); i * 58 < b; i++) {
        const x = i * 58 + some(i) * 30;
        if (some(i + 5) > 0.55 && x > a + 14 && x < b - 14) g.drawImage(scenery.flowers[Math.floor(tick / 30 + i) & 1]!, at(x), ground - 10);
      }
    }
    for (const { x, w: gap } of holes) {
      const [a, b] = [at(x) + 1, at(x + gap) - 1],
        deep = h - ground;
      [0x240000, 0x490000, 0x6d0000, 0x920000].forEach((c, i) => fill(ink(hex(c)), a, ground + Math.round((i * deep) / 4), b - a, Math.ceil(deep / 4)));
      // Lava, at the bottom of it all.
      for (let px = a; px < b; px++) {
        const top = h - 7 + Math.round(Math.sin((px + left) / 5 + Math.floor(tick / 8) / 2) * 1.4);
        fill("#ffdb49", px, top, 1, 1);
        fill("#ff6d00", px, top + 1, 1, 3);
        fill("#db2400", px, top + 4, 1, 9);
      }
      for (const [i, [text, c]] of (
        [
          ["<<< you", 0x92ffb6],
          ["=====", 0xdbdbdb],
          [">>> main", 0xffb692],
        ] as const
      ).entries())
        word(text, (a + b) >> 1, ground + 8 + i * 10, hex(c), { bold: false });
    }

    // Where a PR is taken, the world shows the code it is made of.
    for (const { x, y, mid, text, kind, left: rest } of v.lit) {
      const [bright, dim] = kind === "it" ? [0x92dbff, 0x496ddb] : kind === "bad" ? [0xff926d, 0xb62424] : [0x6dff92, 0x249249],
        c = hex(rest > 0.86 ? 0xffffff : rest > 0.3 ? bright : dim),
        [top, low] = [up(y), up(y - 16)],
        from = at(mid) + Math.round((x - mid) / 8) * CELL,
        cell = mesh(`cell ${rest > 0.45}`, CELL, 12, [0, 0, 36], () => (rest > 0.45 ? 1 : 0.5));
      for (let j = 0; j < text.length; j++) {
        if (text[j] === " ") continue;
        g.drawImage(cell.c, 0, 0, CELL, low - top, from + j * CELL, top, CELL, low - top);
        word(text[j]!, from + j * CELL + (CELL >> 1), (top + low) >> 1, c, { bold: false, edge: null });
      }
    }

    // The end of a sprint: a chequered board and a dotted line up to the sky.
    for (let i = Math.max(1, Math.floor(cam / SPRINT)); i * SPRINT < end; i++) {
      const x = at(i * SPRINT),
        text = `Sprint ${i + 1}`,
        y = up(150),
        long = sprite(`word ${text} ${WHITE} undefined undefined`, () => letter(text, WHITE, { bold: true, edge: INK })).c.width + 6;
      for (let y = 0; y < 8; y++) for (const d of [0, 1, 2, 3]) fill((d + (y >> 1)) % 2 ? "#000" : "#fff", x + d * 2 - 4, ground + y, 2, 1);
      for (let y = ground - 1; y > 0; y--) {
        fill("#000", x - 2, y, 4, 1);
        fill((y >> 2) & 1 ? "#ff2424" : "#fff", x - 1, y, 2, 1);
      }
      for (let c = 0; c < long; c += 4) {
        const wave = c ? Math.round(Math.sin(c / 9 - Math.floor(tick / 8) / 2)) : 0;
        fill("#000", x + 2 + c, y - 8 + wave, 4, 16);
        fill(wave > 0 ? "#496ddb" : "#2449b6", x + 2 + c, y - 7 + wave, 4, 14);
        fill("#6d92ff", x + 2 + c, y - 7 + wave, 4, 1);
      }
      word(text, x + 2 + (long >> 1), y, WHITE);
    }

    const shadow = (px: number, x: number, r: number, y = 0) => {
      const size = Math.max(3, Math.round(r * k * Math.max(0.4, 1 - y / 220)));
      if (!open(x)) blit(mesh(`shadow ${size}`, size * 2, 4, INK, (a, b) => (Math.hypot((a - size + 0.5) / size, (b - 1.5) / 2.2) < 1 ? 0.5 : 0)), px - size, ground);
    };
    /** Flames are the end of a sprite, stretched and turned over from one beat to the next. */
    const burning = (one: Sprite, px: number, py: number, seam: number, rising: boolean) => {
      const beat = Math.floor(tick / 5),
        cutAt = one.y + Math.round(seam * k),
        tall = rising ? cutAt : one.c.height - cutAt,
        long = tall + [0, 2, -1, 1][beat & 3]!,
        [x, y] = [px - one.x, py - one.y];
      g.drawImage(one.c, 0, rising ? cutAt : 0, one.c.width, one.c.height - tall, x, rising ? y + cutAt : y, one.c.width, one.c.height - tall);
      g.drawImage(one.c, 0, rising ? 0 : cutAt, one.c.width, tall, x, rising ? y + cutAt - long : y + cutAt, one.c.width, long);
    };

    const bug = (spot: number) => {
      const x = bugX(spot, s.n),
        flip = Math.cos(s.n / 22 + spot) < 0,
        step = Math.floor((((s.n / 3) % (Math.PI * 2)) / (Math.PI * 2)) * 4),
        one = sprite(`bug ${Math.floor(spot) % 2} ${step} ${flip}`, () => {
          const e = live.querySelector(`[data-bug="${spot}"]`);
          return e ? cut(e, [-6, -24, 36, 27], k, 0, flip ? -1 : 1) : { c: canvasOf(1, 1), x: 0, y: 0 };
        });
      shadow(on(x + 9), x + 9, 12);
      blit(one, on(flip ? x + BUG : x), ground + 1);
    };
    /** A calendar event hanging from the sky. */
    const event = (x: number, wide: number, b: number, title: string, c: number) => {
      const [dim, flat, light] = ramp(hex(c)).map(ink) as [string, string, string],
        [a, z, low] = [at(x), at(x + wide), up(b)],
        lw = z - a;
      if (low < 0) return;
      fill("#000", a - 1, 0, lw + 2, low + 1);
      fill(flat, a, 0, lw, low);
      const hour = Math.round(22 * k);
      for (let y = low - Math.round(46 * k), i = 0; y > -hour; y -= hour, i++) {
        fill(dim, a + 4, y, lw - 6, 1);
        fill(light, a + 4, y + 1, lw - 6, 1);
        // Other meetings, further up in the day.
        const busy = ramp(hex([0x496ddb, 0x24b66d, 0xdb4992, 0x9249db][i % 4]!)).map(ink),
          bw = Math.round(lw * (0.3 + some(i + c) * 0.3)),
          bx = a + 6 + Math.round(some(i + 5) * (lw - bw - 12));
        if (some(i + c + 2) < 0.35) continue;
        fill(busy[0]!, bx, y - hour + 4, bw, hour - 6);
        fill(busy[1]!, bx, y - hour + 4, bw - 1, hour - 7);
        fill(busy[2]!, bx, y - hour + 4, bw - 1, 1);
      }
      fill(dim, a, 0, 2, low);
      fill(light, a + 2, 0, 1, low);
      fill(dim, z - 2, 0, 2, low);
      fill(dim, a, low - 2, lw, 2);
      blit(drawn(`guests ${title}`, () => sign(0, 0, 0, title), [-44, -50, 88, 48], (e) => e.lastElementChild!), ((a + z) >> 1) + 1, low);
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
          for (let y = 0; y < 5; y++)
            for (let px = at(x); px < at(x + wide); px++) fill((((px + left - y) % 8) + 8) % 8 < 4 ? "#ffb600" : "#000", px, ground + y, 1, 1);
        event(x + (it.twist === "move" ? MOVED * q : 0), it.twist === "extend" ? 80 + (wide - 80) * p : wide, 50 + (it.twist === "add" ? 400 * q * q : 0), "Meeting", 0xf2cd62);
      } else if (kind !== "conflict") {
        const one = drawn(kind, () => art[kind]({ ...it, x: 0 }, 0), [-4, -82, 62, 84]);
        shadow(at(x + wide / 2), x + wide / 2, wide * 0.62);
        if (kind !== "prod") blit(one, at(x), ground + 1);
        else burning(one, at(x), ground + 1, -60, true);
      }
    }

    if (v.crew) {
      const { kind, x, y } = v.crew,
        one = drawn(kind, () => CREW[kind], [-46, -62, 92, 84]);
      shadow(on(x), x, 20, 60);
      if (kind === "exec") burning(one, on(x), up(y), 8, false);
      else blit(one, on(x), up(y));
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
          return;
        }
        const perk = p.perk,
          one = drawn(perk, () => `<g transform="translate(-12 -9)">${perks[perk].art}</g>`, [-24, -32, 50, 54]);
        if (perk !== "tokens") return blit(one, x, y + float);
        // A coin that turns: the same picture, squeezed.
        const thin = [1, 0.7, 0.3, 0.7][Math.floor(tick / 14) % 4]!,
          cw = Math.round(one.c.width * thin);
        g.drawImage(one.c, x - Math.round(one.x * thin), y - one.y + float, cw, one.c.height);
        return;
      }
      const age = (s.n - taken.n) / 60;
      if (taken.said) word(taken.said, x, y - Math.round((30 + Math.min(1, age) * 6) * k), taken.bad ? [255, 146, 109] : WHITE);
      if (calm || age > 1) return;
      const c = taken.bad ? "#ff4924" : taken.ai ? "#6db6ff" : p.perk ? "#ffdb24" : "#49ff92",
        beat = Math.floor(age * 10) / 10;
      for (let j = 0; j < 12; j++) {
        const a = (j / 12) * Math.PI * 2 + i,
          far = (16 + some(j + i) * 40) * k * (1 - (1 - beat) ** 3);
        star(Math.round(x + Math.cos(a) * far), Math.round(y + Math.sin(a) * far + beat * beat * 16), Math.max(0, 3 - Math.floor(beat * 4) - (j & 1)), c);
      }
    });

    // Trails: beads for the hand, stripes for the AI.
    let next = -Infinity;
    for (const [x, y, ai] of v.trail) {
      if (x < next) continue;
      next = x + (ai ? 4 : 9);
      const [px, py, age] = [at(x), up(-y), (x - cam) / 125];
      if (ai) for (const [d, c] of [[-4, "#2449db"], [-2, "#49b6ff"], [0, "#fff"], [2, "#49b6ff"], [4, "#2449db"]] as const) {
        if (Math.abs(d) <= age * 5) fill(c, px, py + d, Math.ceil(4 * k) + 1, 1);
      } else fill(dark ? "#49ffb6" : "#009249", px, py, age > 0.5 ? 2 : 1, age > 0.5 ? 2 : 1);
    }

    // The player, in the pose the sketch holds, one sprite for each.
    const cool = s.ai && !s.dead,
      scared = !cool && (s.lead < 30 || s.tokens < COST),
      stride = (((s.x / 13) % (Math.PI * 2)) / (Math.PI * 2)) * 8,
      pose = v.idle ? "idle" : s.ground ? `run ${Math.floor(stride)}` : s.ai ? `leap ${s.vy > 0}` : "hop",
      lean = Math.round(v.lean / STEP) * STEP,
      hero = sprite(`hero ${pose} ${lean} ${scared} ${!!s.dead} ${!s.dead && s.n % 400 > 388}`, () => cut(live.querySelector('[data-k="hero"]')!, [-64, -64, 124, 90], k, lean)),
      [hx, hy] = [on(s.x), up(s.y) + 1];
    shadow(hx, s.x, 12, s.y);
    if (cool) {
      // What it leaves behind while the AI has the controls.
      const ghost = sprite(`ghost ${pose} ${lean}`, () => ghostOf(hero, "#2492ff"));
      if (!calm)
        for (const j of [3, 2, 1]) {
          const p = v.trail.findLast(([x, , ai]) => ai && x < s.x - j * 17);
          if (p) blit(ghost, on(p[0]), up(-p[1] - 14) + 1);
        }
    }
    // The robot, redder and bigger as it gains.
    const m = Math.round(bot.m * 5) / 5,
      robot = sprite(`robot ${m} ${bot.fed}`, () => cut(live.querySelector('[data-k="robot"]')!, [-26, -48, 82, 64], (0.8 + m * 0.9) * k));
    shadow(on(bot.x), bot.x, 16 * bot.k, 30);
    blit(robot, on(bot.x), up(bot.y));
    blit(hero, hx, hy);
    for (const c of v.coins) {
      const r = Math.max(2, Math.round(5 * c.k * k)),
        thin = Math.max(1, Math.round(r * [1, 0.6, 0.2, 0.6][Math.floor((c.a / Math.PI) * 4) % 4]!)),
        [x, y] = [on(c.x), up(c.y)];
      fill("#6d2400", x - thin - 1, y - r + 1, thin * 2 + 2, r * 2 - 2);
      fill("#6d2400", x - thin, y - r, thin * 2, r * 2);
      fill("#ffb600", x - thin, y - r + 1, thin * 2, r * 2 - 2);
      fill("#ffff92", x - thin, y - r + 1, 1, r * 2 - 3);
    }

    // The gauge: tokens, and the coffee left above them.
    const full = 22,
      [bx, by] = [hx - 11, hy - Math.round(61 * k) - 1],
      [dim, flat, light] = s.tokens < COST ? ["#920000", "#ff2424", "#ffb692"] : ["#0024b6", "#2492ff", "#b6ffff"],
      rest = Math.round((Math.max(0, s.tokens) / 100) * full);
    fill("#000", bx - 2, by - 1, full + 4, 6);
    fill("#000", bx - 1, by - 2, full + 2, 8);
    fill("#fff", bx - 1, by - 1, full + 2, 6);
    fill("#242449", bx, by, full, 4);
    fill(flat!, bx, by, rest, 4);
    fill(light!, bx, by, rest, 1);
    fill(dim!, bx, by + 3, rest, 1);
    if (s.slow) {
      fill("#000", bx - 1, by - 6, full + 2, 4);
      fill("#db9249", bx, by - 5, Math.round((s.slow / COFFEE) * full), 2);
    }
    if (s.guard)
      for (const [c, d] of [
        ["#000", 1],
        ["#49ff92", 0],
      ] as const)
        for (let i = 0; i < 7; i++) fill(c, bx + full + 4 + i - d, by + (i < 2 ? 1 + i : 5 - i) - d, 2 + d * 2, 2 + d * 2);

    if (v.crew) {
      const { text, x, y } = v.crew,
        one = sprite(`said ${text}`, () => letter(text, INK, { bold: true })),
        [bw, bh] = [one.c.width + 8, 14],
        cy = Math.max(10, up(y + 75)),
        l = Math.min(on(x - 40) - (bw >> 1), Math.max(2, w - bw - 3)),
        t = cy - 7;
      fill("#000", l + 1, t - 1, bw - 2, bh + 2);
      fill("#000", l - 1, t + 1, bw + 2, bh - 2);
      fill("#000", l, t, bw, bh);
      fill("#fff", l + 1, t, bw - 2, bh);
      fill("#fff", l, t + 1, bw, bh - 2);
      fill("#b6b6db", l + 1, t + bh - 1, bw - 2, 1);
      const tip = Math.max(l + 6, Math.min(l + bw - 12, on(x) - 12));
      for (let i = 0; i < 5; i++) {
        fill("#000", tip + i, t + bh + i, 8 - i, 1);
        fill("#fff", tip + 1 + i, t + bh - 1 + i, Math.max(0, 6 - i), 1);
      }
      blit(one, l + (bw >> 1), cy);
    }

    // Pages all over what lies ahead.
    const wall = on(s.x + speed(s.x) * SIGHT);
    if (s.fog && wall < w) {
      const page = sprite("pages", () => {
        const c = canvasOf(72, 92),
          pen = c.getContext("2d")!;
        const dab = (colour: string, x: number, y: number, dw: number, dh: number) => {
          pen.fillStyle = colour;
          pen.fillRect(x, y, dw, dh);
        };
        dab("#6d6d92", 0, 0, 72, 92);
        dab("#ffffdb", 0, 0, 70, 90);
        dab("#fff", 0, 0, 70, 1);
        dab("#dbdbb6", 68, 0, 2, 90);
        dab("#db2424", 6, 6, 28, 4);
        for (let i = 0; i < 15; i++) dab(i % 5 === 4 ? "#6d92db" : "#9292b6", 6, 14 + i * 5, 24 + Math.floor(some(i) * 34), 2);
        return { c, x: 0, y: 0 };
      });
      g.save();
      g.beginPath();
      g.rect(wall, 0, w - wall, h);
      g.clip();
      for (let i = Math.floor((left + wall) / 72); i * 72 - left < w; i++) for (let y = -((i * 41) % 92) - 92; y < h; y += 92) g.drawImage(page.c, i * 72 - left, y);
      g.restore();
      const edge = mesh("fog edge", 14, h, INK, (x) => x / 14);
      g.drawImage(edge.c, wall - 14, 0);
    }
    // The red of the end, through a mesh.
    const near = Math.max(0, bot.m - 0.45) / 0.55;
    if (near) {
      const step = Math.ceil(near * 5);
      g.drawImage(mesh(`danger ${step}`, 24 * step, h, [219, 0, 0], (x) => (x < step * 4 ? 0.5 : 0.25)).c, 0, 0);
    }
  };
  return { draw };
}
