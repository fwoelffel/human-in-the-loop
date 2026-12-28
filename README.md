<div align="center">

# Human in the loop

**The AI can take every jump for you. That is how it takes your job.**

A one-button browser game: merge enough PRs, save your tokens, and don’t let the AI replace you.

<a href="https://human-in-the-loop.fwoelffel.me"><img src="docs/play.svg" alt="Play" width="196" height="52"></a>

Nothing to install, no account. Touch, mouse or space bar.

<a href="https://human-in-the-loop.fwoelffel.me">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/still-dark.webp">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/still-light.webp">
    <source media="(prefers-color-scheme: dark)" srcset="docs/run-dark.webp">
    <img src="docs/run-light.webp" alt="A developer runs with a laptop, a robot in a red tie close behind. They let the AI jump for them: it gets closer, all teeth. A review holds it off, then an executive in a flying armchair makes a meeting longer.">
  </picture>
</a>

</div>

## The dilemma
- **Tap**: you hop by hand. Every PR you merge this way pushes the AI back.
- **Hold**: the AI jumps for you, higher and further. It costs tokens, and it gets closer.

By hand alone, some jumps are too high. With the AI alone, you are replaced. You need both, and the tests check it: a solver plays whole courses, and only gets through six sprints by mixing the two.

## The job
- **Sprints.** Merge enough PRs before the dotted line, or it ends there. Sprint after sprint, it asks for a bigger share of them. Your tokens come back at each line.
- **One course a day.** The same for everyone, drawn from the date. Compare scores with your colleagues, or draw a new seed and play that one again and again.
- **Everything that can go wrong.** Bugs, merge conflicts, legacy code, production on fire, tech debt, meetings, and the stand-up that runs over.
- **Colleagues who want to help.** From the second sprint, a vibecoder spoils your green PRs, unless you picked up a review. A C-level adds, moves and extends meetings, right in front of you.
- **What keeps you going.** Coffee slows time, coins are tokens, reviews hold the AI off.
- **What does not.** A sparkling PR is hallucinated, and takes one away. A pile of pages floods your context, and you no longer see ahead.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/cast-dark.webp">
  <img src="docs/cast-light.webp" alt="Everything in the game, named: bug, merge conflict, legacy code, production down, tech debt, meeting and stand-up; then vibecoder, C-level, PR, pile of PRs, coffee, tokens, review, hallucinated PR and context.">
</picture>

## Good to know
- The first run is an onboarding: each thing comes alone, with a line about it. You can skip it.
- Escape pauses. So does leaving the window.
- “Style” redraws it all: the sketch, sprites in 16 or 32 bits, or low polygons. Same course, same scores.
- Your best scores stay in your browser, one per course. No tracking.
- It follows the light or dark theme of your system, and “Reduce motion” removes the loops and the flourishes.

## Develop
You need the version of Node given in `.nvmrc`.

```bash
npm ci
npm run dev
```

Open the address it prints.

```bash
./scripts/check.sh
```

checks the code. After a change to the rules, let the solver play more courses: `GAME_COURSES=30 npm test`.

No framework, no image file, no library in the browser: the drawings are SVG written by hand, the sprites are cut out of them, and the code that scrolls behind them is the source of the game’s own rules. How it is built is in [CLAUDE.md](CLAUDE.md), how it looks in [DESIGN.md](DESIGN.md), and the rules for commits, code and tests in [CONTRIBUTING.md](CONTRIBUTING.md).

## License
[MIT](LICENSE)
