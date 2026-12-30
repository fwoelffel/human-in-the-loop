---
name: Human in the loop
description: A one-button browser game about working with an AI, in a neon city, framed by graph paper.
colors:
  ground: "#e4e8e3"
  grid: "#cfd6cf"
  sheet: "#f6f7f4"
  hover: "#ebeee9"
  ink: "#1b2420"
  mute: "#5a6860"
  accent: "#1f7a5a"
  ai: "#2563c9"
  scene-hand: "#3cf0a0"
  scene-ai: "#4cb4ff"
  scene-trap: "#ff4ca8"
typography:
  title:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 4.5vw, 2.5rem)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  verdict:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.1
  figure:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1
  body:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 300
    lineHeight: 1.4
  label:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 300
rounded:
  none: "0"
spacing:
  tight: "0.625rem"
  edge: "1rem"
components:
  board:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.none}"
  button:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0.375rem 0.875rem"
  button-hover:
    backgroundColor: "{colors.hover}"
  panel:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.625rem 1rem"
---

# Design System: Human in the loop

## Overview

**Creative North Star: "A window on the neon street"**

The page is a technical sheet on graph paper, very sober: thin rules, square corners, one typeface. The game is the window cut in it: a cyberpunk street in fine pixels, warm and alive. A pink dusk in light, a violet night under a thin rain in dark.

**Key Characteristics:**
- Graph paper and ink lines around the game, neon inside it, and nothing of one in the other.
- Two colours tell the story: green is you, blue is the AI.
- Between the toy and the nightmare: people have a big head on a small body and dress like grown-ups, the AI is a sleek machine and never a monster.
- Pixels, inked like a cartoon: flat tones, and a dark outline readable at the size of a thumb.
- The code of the rules lights up where something happens.

## Colors

The colours of the page are `light-dark()` pairs in `:root` (`src/style.css`) and follow the system. The tokens above are the light values; the `scene-` ones are the same day and night, in `src/art.ts`. The rest of the scene is coloured where it is drawn.

### Primary
- **Hand** (`accent`, #1f7a5a; dark #5cc59c; in the scene, `scene-hand`): you. The jacket, a PR, your trail, the title of the panel, the focus ring.

### Secondary
- **AI** (`ai`, #2563c9; dark #78adff; in the scene, `scene-ai`): it. The robot’s face, the visor, the tokens left, the AI’s trail, the frame of the board during a leap, and the piles of PRs only it can reach.

### Tertiary
- **Trap** (`scene-trap`): a hallucinated or spoilt PR, and what it takes away.
- **Red**: bugs, breaches, conflicts, tokens running out, the robot’s tie, and the glow on the left edge as it gains.
- **Amber**: meetings, coffee and what is left of it, and the hatching on the ground where a meeting is about to land.

### Neutral
- **Paper** (`ground` #e4e8e3, `grid` #cfd6cf; dark #0f1412, #1c2420): the page and its squares.
- **Sheet** (`sheet` #f6f7f4; dark #161d1a): the panel and the buttons.
- **Ink** (`ink`, #1b2420; dark #e3e9e5): text and rules.
- **Muted** (`mute`, #5a6860; dark #8d9b93): labels.

### Named Rules
**The Two Players Rule.** Green is the hand, blue is the AI, everywhere. A new thing that helps by hand is not blue, and the AI never does anything in green.

**The Dark Outline Rule.** Characters and things keep a dark outline, day and night, and each part an ink line of its own colour. The scenery has none.

**The Haze Rule.** The night is never black, but for the sky of a breach: shadows are violet, the haze is pink, and there is a lamp behind every other window. The backdrop is mixed with that haze; what is played is not. Nothing in it looks like an obstacle or a PR.

## Typography

**Body Font:** Bricolage Grotesque, in 300 and 800 only, hosted with the game
**Scene Font:** letters of its own, 5 by 7 dots, and a tiny set for labels (`src/font.ts`)

**Character:** a very light text against very heavy words, nothing in between.

### Hierarchy
- **Title** (800, 1.5 to 2.5rem): the name of the game.
- **Verdict** (800, 1.75rem, `accent`): the first line of the panel, such as "Replaced by the AI".
- **Figure** (800, 1.5rem, tabular): PRs, total, best.
- **Body** (300, 1rem): the panel’s sentence, the buttons.
- **Label** (300, 0.875rem, `mute`): what a figure counts.
- **In the scene** (dots, bold): signs, speech bubbles, what a bonus did. They double where the pixels are too fine to read, on phones.
- **Code** (dots): the listing, set to a grid of 8 by 16 units.

## Layout

Three rows fill the window: the name and the figures, the board, the seed and the buttons. The width stops at 70rem. The page itself does not scroll, on phones upright or on their side.

At least 480 units of the course are in view, and the ground line sits at 76% of the height. The player stands 125 units from the left edge: far enough for the robot to fit behind, close enough to see ahead.

- **40rem and below:** the figures go under the name, the buttons under the seed.
- **20rem high and below**, a phone on its side under the bars of its browser: each figure sits beside its label, and the name shrinks to 1.5rem.

### Named Rules
**The Still Board Rule.** The board never changes size during a run. The buttons that hide keep their room.

**The Forty-Four Rule.** Every button offers at least 2.75rem (44px) both ways. The board itself is one button.

## Elevation & Depth

The page is flat, without shadow: the sheet is lighter than the paper, and a 2px ink line does the rest.

In the scene, depth is a pace: the sky stays, towers, hologram and street slide at their own speed, and the walkway follows the course. Light comes from the street, pink from ahead and cyan from behind, and is added in steps joined by dots, never in a smooth blur. The wet road hands the street back.

The AI’s light is a halo around the player while it flies, and a 3px `ai` line around the board. The red glow on the left edge says it is close.

## Shapes

- **Page:** square corners, 2px ink lines.
- **Pixels:** about 1.3 in a unit of the course. One is a whole number of the screen’s, without smoothing, and the course slides as one.
- **Sprites:** drawn with curves in the rules’ units, up being negative (`art.ts`), then cut at the size they are shown (`kit.ts`): three flat tones a part, its ink line, the dark outline, the light on both sides.
- **Glass:** signs, screens and bubbles are dark glass with their edge alight.

## Components

### Board
The window, framed in ink. During a leap, the frame turns `ai`.

### Panel
A framed note at the top of the board: a verdict, then one sentence. It never catches a press.

### Buttons
Square, framed, on `sheet`; `hover` when pointed at. The keyboard adds a 3px `accent` outline, 3px away.

### Characters
- **The player:** purple hair, headphones, green jacket. Types while running, throws an arm up in a hop, flies like a superhero in a leap, a visor over the eyes. The eyes widen when the robot is close or the tokens are low.
- **The AI:** a white machine, a screen for a face, a red tie. It smiles from afar; as it gains, it grows, frowns, turns from blue to pink and reaches out, no more.
- **The vibecoder:** purple jacket, white hair, pink visor, phone in hand, on a flying board.
- **The C-level:** grey suit, silver hair, golden phone, never leaves the flying armchair.

### Obstacles
On the ground to be jumped, or hanging from above to be passed under. The drawing fills its box in the rules, bar a few flames.

In a breach, a bug grows into a **centipede** as the player gets near, ring by ring: three times as long, lower and slower, each ring a piece of the ladybird’s shell with a spike. A **wasp** dives from the sky, its shadow first, and flies off to the left at the height of a hop: torn wings, three eyes, jaws and a sting. Their outlines tell them apart, not their colours.

### Breach sign
Dark glass edged in red at the top of the scene, between two warning signs. It lights up before the first monster, and says when the breach is patched.

### Bonuses and traps
The same size and height as a PR, so that telling them apart is part of the game. A trap always gives itself away: the R the wrong way round and sparkles for a hallucinated PR, a warning sign for the pile of pages.

### The listing
The source of the rules. It shows only when it lights up, in rings around a PR taken or a leap: whole characters on dark squares that hide the backdrop, scrambled first. Green by hand, blue by the AI, pink for a trap.

### Backdrop
One street, painted once for a size and a theme, then only slid (`scenery.ts`). Signs are made up. Two boards sell the future over the low roofs: “Your job, but faster” and “We ship on Fridays”. A single sign flickers, slowly.

A breach brings a storm: a ceiling of dark clouds rolls in over a sky of embers, the street darkens to violet, lightning falls behind the towers, and the rain pours, day and night. What is played keeps its colours. A flash only fades, and there is one every 1.4s at most: nothing strobes.

### Motion
- **A stride** has 24 pictures. One posture melts into the next: a jump follows its speed, a landing gives, the visor comes down when the AI takes over.
- **Sprites are made while the game waits**, for a run never to stutter.
- **Light in the listing:** 1s. **Ring of a PR taken:** 0.5s.
- **Tokens spent:** small coins tossed around the player, then sucked into the robot’s mouth.

### Named Rules
**The Rest Rule.** Before a run, paused or over, nothing moves. "Reduce motion" also stills the backdrop, and removes the loops, the rain, the lightning, the embers, the ring, the ghosts of a leap, the flying coins and the scrambled code.

## Do's and Don'ts

### Do:
- **Do** draw in the rules’ units, and keep to the rules’ boxes.
- **Do** use the variables of `:root` in the page, and `INKS` in the scene, for any colour that already has a name.
- **Do** give what is good and what is bad different shapes, not only different colours.
- **Do** look at every drawing in light and in dark, and at the size of a phone.
- **Do** write jokes that fit in a speech bubble.

### Don't:
- **Don't** use blue for the player or green for the AI.
- **Don't** add an image file to the game: everything is drawn by code.
- **Don't** round the corners of the page or give it shadows, or let the neon out of the board.
- **Don't** add a third weight of the typeface.
- **Don't** put a real brand, product or person in the scene.
