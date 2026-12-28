# Contributing

For people and coding agents alike. `CLAUDE.md` imports this file; it also holds the architecture, the commands and the decisions.

## Before you start
- **A feature**: read `PRODUCT.md` first; "Lasting limits" lists what the game will not do. From outside, open an issue before writing code.
- **Anything visible**: read `DESIGN.md` first, and use the vocabulary of `PRODUCT.md` (hand, leap, lead, sprint…) in the game and in the code.

## Branches
- Trunk-based: short branches from `main`, named `<type>/<topic>` with the types below, such as `feat/friday-deploy`.
- The history is linear: rebase on `main`, then fast-forward. Outside contributions go through a pull request.

## Commits
[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): `<type>(<scope>): <subject>`

| Type | For |
| --- | --- |
| `feat` | something new for the player |
| `fix` | a bug they could meet (not the ladybird) |
| `perf` | same behaviour, faster or lighter |
| `refactor` | same behaviour, other code |
| `test` | tests only |
| `docs` | documentation only |
| `build` | dependencies, Vite |
| `ci` | GitHub workflows |
| `chore` | the rest |

- **Scope**: `rules`, `art` (the drawings and `src/looks/`) or `ui` (the page and `game.ts`), when the change sits in one. Otherwise none.
- **Subject**: in English, imperative, lower case, no full stop, 72 characters at most for the whole line. It says what changes for the player or the reader, not which files moved.
- **Body**: optional, a line or two on why. Leave out what the diff or the README already says.
- **Trailers**: only `BREAKING CHANGE:` and issue references. Tools and agents do not sign.
- **Breaking** (`!` after the type or scope, and a `BREAKING CHANGE:` line): a seed no longer draws the same course, or a run on it no longer scores the same. The best scores already kept stop comparing.
- **One commit, one change**, which passes `./scripts/check.sh` on its own. A refactoring that prepares a feature is its own commit, before it.

```text
feat(art): give the C-level a golden phone
fix(ui): pause when the window loses the focus
feat(rules)!: let coffee last longer
build: update Vite to 8.5
```

## Code
- **Everything is in English**: code, game, documents, commit messages.
- **The rules stay pure.** What decides a run lives in `src/rules.ts`; the page only draws it. Chance comes from the seed, through `dice`. A draw added in the middle of a course changes every course after it: that is breaking.
- **Drawings keep to the boxes** of the rules, in `src/art.ts`, with their colours in `src/style.css`. The 16-bit and 32-bit styles make their sprites out of them; low poly needs its own model, in `src/looks/low-poly/scene.ts`. Look at all four.
- **Accessibility is part of the change**: keyboard, visible focus, "Reduce motion", and nothing told by colour alone.
- **Dependencies**: the latest versions of Node (`.nvmrc`, `engines`) and of every package. Dependabot proposes the updates, and the CI merges the minor ones once it has passed. Major versions and GitHub Actions wait for a review. The browser gets no library: adding one is a decision to note in `CLAUDE.md`.
- **No secrets** in the code or the tests.

## Tests
- A fix to the rules starts with a test that fails without it.
- `src/rules.test.ts` plays the rules without a browser. After a change to them, run it on more courses: `GAME_COURSES=30 npm test`.

## Before you merge
1. `./scripts/check.sh` exits with 0.
2. After a change to what is seen: play it, by touch and with the keyboard, in light and in dark, with "Reduce motion", on a computer and at 375 × 812, 320 × 568 and 812 × 375. Include Safari, and every style.
3. Every document the change makes wrong is updated in the same commit: `README.md`, `PRODUCT.md`, `DESIGN.md`, `CLAUDE.md`.
4. If the game no longer looks like the pictures of the README, retake them, in light and in dark: the course of 16 May 2027 (seed 20270516), window of 1000 × 680. `docs/run-*.webp` starts near the end of sprint 2 and lasts 130 frames at 15 a second, encoded with `img2webp -kmin 9 -kmax 30 -lossy -q 60 -d 67`; `docs/still-*.webp` is one of its frames at double density; `docs/cast-*.webp` lines up the drawings of `src/art.ts`.
5. What was not checked is said in the pull request, or to the person who asked for the change.
