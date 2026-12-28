import type { Course, Run, Visit } from "../rules.ts";

/** What game.ts tells a look about a run, at each picture. A look draws it, and decides nothing. */
export interface View {
  s: Run;
  course: Course;
  /** The size in view, the height under the ground line, the left edge. */ W: number;
  H: number;
  under: number;
  cam: number;
  dark: boolean;
  /** "Reduce motion". */ calm: boolean;
  /** Waiting for the first press. */ idle: boolean;
  /** How far the player leans, in degrees. */ lean: number;
  /** Each limb of the player, as the path the sketch draws. */ limbs: Record<string, string>;
  trail: [number, number, boolean][];
  bot: { x: number; y: number; k: number; m: number; near: number; fed: boolean };
  crew?: { kind: Visit["kind"]; x: number; y: number; text: string };
  coins: { x: number; y: number; k: number; a: number }[];
  /** What was picked up, by its place in the course: when, by whom, and what it did. */
  taken: Map<number, { n: number; ai: boolean; bad: boolean; said: string }>;
  /** The code lit up behind the run, around `mid`: rows of characters 8 units wide, from their top left, fading from 1 to 0. */
  lit: { x: number; y: number; mid: number; text: string; kind: string; left: number }[];
}
export interface Look {
  draw(v: View): void;
  /** The letters may have been cut before the typeface was there. */ forget?(): void;
}
/** Plugs a look into a canvas; `live` is the sketch, posed by the game, and `bench` an SVG to lay drawings on. Nothing where the browser cannot. */
export type MakeLook = (canvas: HTMLCanvasElement, live: SVGSVGElement, bench: SVGSVGElement) => Look | undefined;
