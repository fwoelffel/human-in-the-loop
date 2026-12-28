# Human in the loop

A one-button browser game about a developer working with an AI. What it is and is not: `PRODUCT.md`. How it looks: `DESIGN.md`.

## Stack
Vite, TypeScript, SVG and CSS. No framework and no library in the browser; the only package it ships is its typeface. No server, no environment variable.

## Architecture
- `src/rules.ts` — the rules: the course drawn from a seed, and `step`, one tick of a run (120 a second). Pure and deterministic: no page, no clock, no `Math.random`, and Oxlint enforces it.
- `src/art.ts` — the drawings, as SVG strings. No page either.
- `src/game.ts` — draws the state of the rules in the page, reads the button, keeps the best scores. It finds its elements by `data-k`.
- `src/looks/` — the other styles, over the same state: `16-bit`, `32-bit` and `low-poly`, one directory each, its `scene.ts` first. A look reads the `View` (`view.ts`) that `game.ts` fills, and decides nothing. The first two cut their sprites out of the drawings of `art.ts`, with `pixels.ts`; the third has models of its own, on WebGL. A new one is a line in `LOOKS`, in `game.ts`.
- `src/style.css` — the page, then the colours of the drawings (`.game-art`) and their loops (`.game-scene`).
- `index.html` — the frame around the scene.
- `src/rules.test.ts` — a solver plays whole courses: mixing the hand and the AI must get through six sprints, either one alone must not.
- `vite.config.ts` — cuts the listing shown behind the game out of `src/rules.ts`, from the comment "A course is endless" on: keep that comment.

## How it behaves
- **Seeds:** the day’s is the date (`YYYYMMDD`, the player’s own day). "New seed" draws six digits, never mistaken for a day.
- **Storage** (`localStorage`): `human-in-the-loop:<seed>`, the best score of a course, `human-in-the-loop:onboarded`, and `human-in-the-loop:look`, the place of the style in `LOOKS`. When it is refused, the game forgets and goes on.
- **Frames** are computed during a run only. Escape, leaving the window or hiding the tab pauses.
- **`shortcut:`** marks a known limit in the code, with when to lift it.

## Commands
- `./scripts/check.sh` — quality gate, as in CI
- `GAME_COURSES=30 npm test` — the solver on more courses, after a change to the rules
- `npm run dev`
- `npm run build` — what the CI publishes from `main` to https://human-in-the-loop.fwoelffel.me (GitHub Pages), once the repository is public

## Contributing
Commit format, branches, code, tests and what to check before merging:

@CONTRIBUTING.md

## Decisions
- 2026-12-28 · Its own repository: the game was born as an appendix of [fwoelffel.me](https://fwoelffel.me).
- 2026-12-28 · The page opens on the game, without a home screen: its first panel says it all.
- 2026-12-28 · The test runner of Node rather than Vitest: the rules need nothing more.
- 2026-12-28 · No browser tests: what they would cover changes little, and is checked by hand (see "Before you merge").
- 2026-12-28 · Four styles to choose from, for one game: the sketch stays the default, the rules and the scores are the same. They are written by hand, without a library, WebGL included.
