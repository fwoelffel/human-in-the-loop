# Human in the loop

A one-button browser game about a developer working with an AI. What it is and is not: `PRODUCT.md`. How it looks: `DESIGN.md`.

## Stack
Vite, TypeScript, canvas and CSS. No framework and no library in the browser; the only package it ships is its typeface. No server, no environment variable.

## Architecture
- `src/rules.ts` — the rules: the course drawn from a seed, and `step`, one tick of a run (120 a second). Pure and deterministic: no page, no clock, no `Math.random`, and Oxlint enforces it.
- `src/game.ts` — runs the rules, reads the button, keeps the best scores, and tells the scene what to show: a `View`. It finds its elements by `data-k`.
- `src/scene.ts` — draws a `View` in the canvas, and decides nothing. The city behind is in `scenery.ts`, the characters and the things in `art.ts`, how a drawing becomes a sprite in `kit.ts`, the letters in `font.ts`.
- `src/style.css` — the page.
- `index.html` — the frame around the scene.
- `src/rules.test.ts` — a solver plays whole courses: mixing the hand and the AI must get through six sprints, either one alone must not.
- `vite.config.ts` — cuts the listing that lights up behind the game out of `src/rules.ts`, from the comment "A course is endless" on: keep that comment.

## How it behaves
- **Seeds:** the day’s is the date (`YYYYMMDD`, the player’s own day). "New seed" draws six digits, never mistaken for a day.
- **Storage** (`localStorage`): `human-in-the-loop:<seed>`, the best score of a course, and `human-in-the-loop:onboarded`. When it is refused, the game forgets and goes on.
- **Frames** are computed during a run only. Escape, leaving the window or hiding the tab pauses.
- **`shortcut:`** marks a known limit in the code, with when to lift it.

## Commands
- `npm run check` — lint, types and tests, as in CI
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
- 2026-12-30 · One style, neon, instead of four to choose from: a single one to draw, check and explain. The others are in the history, up to `dc481aa`.
