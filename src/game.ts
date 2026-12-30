/**
 * The game, running: it draws the rules' state (rules.ts) as a scene (scene.ts)
 * in the page (index.html), and reads one button.
 *
 * `data-k` names what the script fills. Frames run only during a run: waiting,
 * paused or over, nothing is computed.
 */
import {
  AHEAD,
  DT,
  ENTER,
  LESSONS,
  ONBOARDED,
  RECHARGE,
  SLOW,
  drop,
  makeCourse,
  makeOnboarding,
  runner,
  settled,
  speed,
  step,
  turned,
  type Course,
  type Perk,
  type Pr,
  type Run,
} from "./rules.ts";
import { makeScene, type View } from "./scene.ts";

const WHY: Record<Exclude<Run["dead"], "">, string> = {
  bug: "Stopped by a bug",
  conflict: "Lost in a merge conflict",
  legacy: "Tripped on legacy code",
  prod: "Production is down",
  debt: "Buried in tech debt",
  meeting: "Stuck in a meeting",
  standup: "The stand-up ran over",
  replaced: "Replaced by the AI",
  quota: "Not enough PRs",
  zeroday: "Exploited by a zero-day",
  wasp: "Stung by a zero-day",
};
// What a bonus or a trap says once picked up, then what the colleagues say, and the breaches.
const GOT: Record<Perk, string> = {
  coffee: "Coffee: slower",
  tokens: `+${RECHARGE} tokens`,
  fake: "Hallucinated: −1",
  context: "Context full",
  review: "Reviewed",
};
const HELLO = {
  vibe: ["Hey, I\u2019m the new dev!", "Vibes only today", "I rewrote it overnight"],
  exec: ["Back from a conference!", "I had an idea in the shower", "Our competitors do this"],
};
const SAID = {
  vibe: [
    "Shipped it, didn\u2019t read it",
    "It works on my prompt",
    "Tests? Vibes.",
    "LGTM, never opened it",
    "It compiles, I think",
    "Who is Git?",
  ],
  guard: ["You review these?!", "You read the diff?!"],
  add: ["Quick sync?", "Let\u2019s align", "Everyone in a room, now"],
  move: ["Can we do it earlier?", "My flight moved"],
  extend: ["5 more minutes!", "One last slide"],
};
const BREACH = {
  found: ["Zero-day found", "Zero-day: 9.8 out of 10", "Zero-day, since 2009"],
  open: ["Patch due Monday", "Nobody owns that library", "It was in the changelog", "Do not tell the press"],
  over: ["Patched. Probably.", "Patched, by a new library"],
};
const pick = (l: string[], i: number) => l[i % l.length]!;
const HOW = "Tap to hop, hold for the AI.";
const HERO = 125; // where the player stands, from the left edge
const VIEW = 480; // least width in view
const GROUND = 0.76; // the ground line, down the height
const DOTS = 1.3; // pixels of the scene in a unit of the course
const KEYS = [" ", "ArrowUp", "Enter"];
const KNOWN = "human-in-the-loop:onboarded";

// Private browsing may refuse storage: the game then forgets, and goes on.
const memory = {
  get(k: string) {
    try {
      return Number(localStorage.getItem(k)) || 0;
    } catch {
      return 0;
    }
  },
  set(k: string, v: number) {
    try {
      localStorage.setItem(k, String(v));
    } catch {
      /* not kept */
    }
  },
};
/** 1200 characters of the rules' own source, cut out at build time (vite.config.ts). */
declare const __LISTING__: string;

const parts = new Map<string, HTMLElement>();
for (const e of document.querySelectorAll<HTMLElement>("[data-k]")) parts.set(e.dataset.k!, e);
const $ = (k: string) => parts.get(k)!;
const show = (k: string, on: boolean) => $(k).toggleAttribute("hidden", !on);
const board = $("board");
const canvas = $("scene") as HTMLCanvasElement;
const paint = makeScene(canvas);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const dark = matchMedia("(prefers-color-scheme: dark)");

let custom = 0; // a seed asked for by hand; 0 plays the day's
let seed = 0,
  date = "",
  key = "",
  best = 0;
let s: Run, course: Course;
let phase: "ready" | "run" | "pause" | "over" = "ready";
let held = false,
  tapped = false,
  last = 0,
  left = 0,
  overAt = -1e9;
let W = VIEW,
  H = 300;
let intro = false,
  lesson = -1,
  saves: Run[] = [];
// What the scene shows beyond the rules: it changes nothing in a run.
let trail: View["trail"] = [];
const got: View["taken"] = new Map(),
  spoilt = new Set<number>(); // PRs the vibecoder has ruined
let purse = 100, // tokens the scene has already taken into account
  coins: { from: number; last: number; x: number; dx: number; up: number; spin: number }[] = [];
let glow: { x: number; y: number; mid: number; text: string; kind: string; ring: number; n: number }[] = [];

const wipe = () => {
  trail = [];
  coins = [];
  glow = [];
  spoilt.clear();
  for (const i of got.keys()) if (i >= s.j) got.delete(i);
};

function newRun() {
  const d = new Date();
  seed = custom || d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  date = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  key = `human-in-the-loop:${seed}`;
  best = memory.get(key);
  course = intro ? makeOnboarding() : makeCourse(seed);
  s = runner();
  lesson = -1;
  saves = [];
  wipe();
  $("intro").textContent = intro ? "Skip onboarding" : "Onboarding";
  $("best").textContent = String(best);
  $("bestOf").textContent = custom ? "Seed best" : "Best today";
  $("seed").textContent = String(seed);
  $("seedOf").textContent = custom ? "drawn at random" : "today’s, the same for everyone";
  show("reseed", !intro);
  show("today", !intro);
  $("today").toggleAttribute("data-off", !custom);
}

/** The visiting colleague rides ahead of the player: right over what is about to change. */
function visiting(): View["crew"] {
  // Spoilt PRs turn before the player's eyes.
  for (let i = s.j; course.prs[i] && course.prs[i]!.x < s.x + W; i++) {
    const p = course.prs[i]!,
      bad = turned(p, s);
    if (bad === spoilt.has(i)) continue;
    if (!bad) spoilt.delete(i);
    else {
      spoilt.add(i);
      light(p.x + p.w / 2, -p.y - 9, 42, "bad");
    }
  }
  const visit = course.visit?.(s.x);
  if (!visit || visit.kind === "breach" || s.x >= visit.to + 450) return;
  const { kind, from, to, n } = visit,
    v = speed(s.x),
    at = s.x - from;
  const lead = kind === "vibe" ? AHEAD * v : drop(v),
    t = Math.min(1, at / (v * 0.9)),
    out = Math.max(0, s.x - to + lead) * 1.6;
  const next = course.items.findIndex((i) => i.twist && i.x + 60 > s.x),
    it = course.items[next];
  const text =
    kind === "vibe" && s.guard
      ? pick(SAID.guard, n)
      : it?.twist && settled(it, s.x + v * 0.35)
        ? pick(SAID[it.twist], next)
        : kind === "vibe" && at > ENTER - lead
          ? pick(SAID.vibe, n * 2 + Math.floor(at / 800))
          : pick(HELLO[kind], n);
  return {
    kind,
    text,
    x: s.x - 160 + (lead + 160) * t * (2 - t) + out,
    y: -(kind === "vibe" ? -20 : Math.max(-128, 90 - H * GROUND)) - (calm.matches ? 0 : Math.sin(s.n / 14) * 3),
  };
}

/** What the sign says while a breach is open and a moment after, and the storm that comes and goes with it. */
function breaching(): View["breach"] {
  const visit = course.visit?.(s.x);
  if (visit?.kind !== "breach" || s.x >= visit.to + 450) return;
  const { from, to, n } = visit;
  const text =
    s.x >= to ? pick(BREACH.over, n) : s.x < from + ENTER ? pick(BREACH.found, n) : pick(BREACH.open, n + Math.floor((s.x - from - ENTER) / 700));
  return { text, storm: Math.min(1, (s.x - from) / 450, (to + 450 - s.x) / 450) };
}

/** The robot hovers behind, as far as the lead left, and turns nasty as it gains: m goes from 0 (far, friendly) to 1 (here). */
function chasing(): View["bot"] {
  const lead = Math.max(0, s.lead),
    m = Math.max(0, 1 - lead / 80),
    near = Math.max(0, m - 0.45) / 0.55,
    shake = calm.matches ? 0 : near * Math.sin(s.n * 0.9) * 2.5;
  return {
    x: s.x - 24 - lead * 1.1 + shake,
    y: 14 + Math.sin(s.x / 40) * 4 - near * 8,
    k: 0.8 + m * 0.9,
    m,
    near,
    fed: coins.some((c) => s.n - c.from > c.last * 0.6),
  };
}

/** Spent tokens fly out of the gauge as small coins, one for every two, and the robot sucks them in. */
function spending(bot: View["bot"]): View["coins"] {
  if (s.tokens > purse || phase !== "run" || calm.matches) purse = s.tokens;
  for (; purse - s.tokens >= 2; purse -= 2)
    coins.push({
      from: s.n,
      last: 80 + Math.random() * 45,
      x: s.tokens * 0.27 - 13.5,
      dx: Math.random() * 80 - 25,
      up: 15 + Math.random() * 38,
      spin: 0.2 + Math.random() * 0.15,
    });
  coins = coins.filter((c) => s.n - c.from < c.last);
  // First a toss around the player, then a pull that takes over, down to the robot's mouth.
  return coins.map((c) => {
    const t = (s.n - c.from) / c.last,
      out = 1 - (1 - t) ** 3,
      pull = t ** 3,
      x = s.x + c.x + c.dx * out,
      y = s.y + 57 + c.up * out;
    return { x: x + (bot.x + 2 * bot.k - x) * pull, y: y + (bot.y + 12 * bot.k - y) * pull, k: 1 - 0.6 * pull, a: (s.n - c.from) * c.spin };
  });
}

// The rules' own source, behind the game: it lights up by whole characters.
const CW = 8,
  CH = 16,
  COLS = 60,
  ROWS = 20;
const charAt = (c: number, l: number) =>
  __LISTING__[(((l % ROWS) + ROWS) % ROWS) * COLS + (((c % COLS) + COLS) % COLS)] ?? " ";
const GLYPHS = "{}[]()<>=+*/&|!?;:#$%01";
/** Lights the code around a point in rings, from the middle out. */
function light(x: number, y: number, r: number, kind = "") {
  const c0 = Math.floor((x - r) / CW),
    c1 = Math.ceil((x + r) / CW);
  glow = glow.filter((g) => s.n - g.n < 150);
  for (let l = Math.floor((y - r) / CH); l <= Math.min(-1, (y + r) / CH); l++) {
    const rows = ["", "", ""];
    // Each character belongs to one ring at most; the noise makes the edges ragged.
    for (let c = c0; c < c1; c++) {
      const d = Math.max(0, Math.hypot((c + 0.5) * CW - x, (l + 0.5) * CH - y) / r + (Math.random() - 0.5) * 0.25);
      for (let i = 0; i < 3; i++) rows[i] += Math.floor(d * 3) === i ? charAt(c, l) : " ";
    }
    rows.forEach((row, ring) => {
      const text = row.trim();
      if (text) glow.push({ x: (c0 + row.search(/\S/)) * CW, y: -l * CH, mid: x, text, kind, ring, n: s.n });
    });
  }
}
/** What each lit row says now, scrambled first, and how bright it still is. */
const glowing = (): View["lit"] =>
  glow.flatMap(({ x, y, mid, text, kind, ring, n }) => {
    const age = (s.n - n) / 120 - ring * 0.07,
      beat = Math.floor(age / 0.055);
    if (age < 0 || age >= 1) return [];
    const said = calm.matches || beat >= 6 + ring ? text : text.replace(/\S/g, (_, j: number) => GLYPHS[(j * 7 + y + beat * 5) % GLYPHS.length]!);
    return [{ x, y, mid, text: said, kind, left: 1 - age }];
  });

function draw() {
  const cam = s.x - HERO;
  course.need(cam + W + 100);
  while (trail[0] && trail[0][0] < cam - 20) trail.shift();
  board.classList.toggle("leap", s.ai && !s.dead);
  $("sprint").textContent = `Sprint ${s.sprint + 1}`;
  $("quota").textContent = `${s.merged}/${course.quota(s.sprint)} PRs`;
  $("total").textContent = String(s.total);
  const crew = visiting(),
    bot = chasing();
  paint({
    ...{ s, course, W, H, cam, trail, crew, bot, taken: got },
    breach: breaching(),
    idle: phase === "ready",
    resting: phase !== "run",
    under: H * (1 - GROUND),
    dark: dark.matches,
    calm: calm.matches,
    coins: spending(bot),
    lit: glowing(),
  });
}

function taken(p: Pr) {
  if (p.n || s.bad) light(p.x + p.w / 2, -p.y - 9, s.bad ? 60 : p.n > 1 ? 130 : 85, s.bad ? "bad" : s.ai ? "it" : "");
  const perk = s.bad ? "fake" : p.perk;
  got.set(s.got, { n: s.n, ai: s.ai, bad: s.bad, said: perk ? GOT[perk] : "" });
}
const panel = (big: string, small: string) => {
  show("panel", !!(big || small));
  show("big", !!big);
  $("big").textContent = big;
  $("small").textContent = small;
};
const report = () =>
  `${s.total} PR${s.total === 1 ? "" : "s"} merged, ${s.total ? Math.round((s.byAi / s.total) * 100) : 0}% with AI, sprint ${s.sprint + 1}`;

function frame(now: number) {
  if (phase !== "run") return;
  left += (Math.min(50, Math.max(0, now - last)) / 1000) * (s.slow ? SLOW : 1) * (intro ? 0.8 : 1);
  last = now;
  while (left >= DT && !s.dead) {
    left -= DT;
    const flown = s.ai;
    step(s, held || tapped, course);
    tapped = false;
    if (s.ai && !flown) light(s.x, -s.y - 20, 56, "it");
    if (s.got >= 0) taken(course.prs[s.got]!);
  }
  trail.push([s.x, -s.y - 14, s.ai]);
  if (intro) teach();
  if (phase !== "run") return;
  if (s.dead) over();
  draw();
  requestAnimationFrame(frame);
}
function run() {
  phase = "run";
  left = 0;
  last = performance.now();
  panel("", intro ? LESSONS[Math.max(0, lesson)]![1] : "");
  for (const k of ["copy", "reseed", "today"]) show(k, false);
  show("intro", intro);
  requestAnimationFrame(frame);
}
function over() {
  if (!s.dead) return;
  phase = "over";
  overAt = performance.now();
  held = false;
  const record = s.total > best;
  if (record) {
    best = s.total;
    memory.set(key, best);
    $("best").textContent = String(best);
  }
  panel(WHY[s.dead], `${report()}${record ? ": new best" : ""}. Press to run again.`);
  $("copy").textContent = "Copy";
  for (const k of ["copy", "intro", "reseed", "today"]) show(k, true);
}
// Follows the lessons; a mistake goes back to the start of the lesson, a missed quota to the first PRs.
function teach() {
  if (s.dead) {
    const why = WHY[s.dead];
    if (s.dead === "quota") lesson = 1;
    s = { ...saves[lesson]! };
    held = tapped = false;
    wipe();
    return panel("", `${why}. ${LESSONS[lesson]![1]}`);
  }
  const next = LESSONS[lesson + 1];
  if (next && s.ground && s.x >= next[0]) {
    // Full gauges: from a save short of tokens or lead, the lesson could never be passed.
    saves[++lesson] = { ...s, tokens: 100, lead: 80 };
    panel("", next[1]);
  }
  if (s.x >= ONBOARDED) onboarded("You are onboarded", `${HOW} This run counts. Press to start.`);
}
/** A new run, waiting for the first press. */
function ready(title: string, text = `${HOW} Press to start.`) {
  phase = "ready";
  held = false;
  newRun();
  draw();
  show("copy", false);
  show("intro", true);
  panel(title, text);
}
function onboarded(title: string, text?: string) {
  intro = false;
  memory.set(KNOWN, 1);
  overAt = performance.now();
  ready(title, text);
}
function pause() {
  if (phase !== "run") return;
  phase = "pause";
  held = false;
  panel("Paused", "Press to go on.");
}
function press() {
  if (phase === "run") {
    held = tapped = true;
    return;
  }
  if (performance.now() - overAt < 450) return; // no restart on the press that came too late
  // Drawn again even before a first run: the day may have changed since the page opened.
  if (phase !== "pause") {
    newRun();
    draw();
  }
  run();
}

board.addEventListener("pointerdown", (e) => {
  if (e.isPrimary && !e.button) press();
});
board.addEventListener("contextmenu", (e) => e.preventDefault());
// On iOS, a long press selects the nearest text, even outside the board. Two fingers still zoom.
board.addEventListener(
  "touchstart",
  (e) => {
    if (e.touches.length === 1) e.preventDefault();
  },
  { passive: false },
);
for (const type of ["pointerup", "pointercancel"] as const)
  addEventListener(type, (e) => {
    if (e.isPrimary) held = false;
  });
addEventListener("keydown", (e) => {
  if (e.key === "Escape") return pause();
  if (!KEYS.includes(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
  const button = (e.target as Element).closest?.("button");
  if (button && button !== board) return;
  e.preventDefault();
  if (!e.repeat) press();
});
addEventListener("keyup", (e) => {
  if (KEYS.includes(e.key)) held = false;
});
addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});

$("intro").addEventListener("click", () => {
  board.focus({ preventScroll: true });
  if (intro) return onboarded("Keep your job");
  intro = true;
  ready("");
  run();
});
const reseed = (to: number, title: string) => {
  custom = to;
  board.focus({ preventScroll: true });
  ready(title);
};
// Six digits, so that it never passes for a day's.
$("reseed").addEventListener("click", () => reseed(1e5 + Math.floor(Math.random() * 9e5), "New course"));
$("today").addEventListener("click", () => reseed(0, "Keep your job"));
$("copy").addEventListener("click", async () => {
  if (!s.dead) return;
  const text = `Human in the loop, ${custom ? "" : `${date}, `}seed ${seed}\n${WHY[s.dead]}: ${report()}`;
  try {
    await navigator.clipboard.writeText(text);
    $("copy").textContent = "Copied";
  } catch {
    $("small").textContent = text;
  }
});

dark.addEventListener("change", () => draw());

// shortcut: at least 480 units in view, but a wide, short screen sees further ahead; letterbox it before comparing scores online.
function fit() {
  const w = board.clientWidth,
    h = board.clientHeight;
  if (!h) return;
  H = Math.max(250, (VIEW * h) / w);
  W = (H * w) / h;
  // A pixel of the scene is a whole number of the screen's.
  const dot = Math.max(1, Math.round((w * devicePixelRatio) / W / DOTS));
  canvas.width = Math.round((w * devicePixelRatio) / dot);
  canvas.height = Math.round((h * devicePixelRatio) / dot);
  if (s) draw();
}
new ResizeObserver(fit).observe(board);

intro = !memory.get(KNOWN);
fit(); // before the first drawing, for the city to be painted once
ready(
  "Keep your job",
  intro
    ? "You are a developer. Merge PRs, mind your tokens, and don’t let the AI replace you. Press to start."
    : undefined,
);
