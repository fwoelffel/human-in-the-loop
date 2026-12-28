---
name: Human in the loop
description: A one-button browser game about working with an AI, drawn on graph paper.
colors:
  ground: "#e4e8e3"
  grid: "#cfd6cf"
  sheet: "#f6f7f4"
  line: "#dfe5de"
  code: "#d9e1d8"
  hover: "#ebeee9"
  ink: "#1b2420"
  mute: "#5a6860"
  on: "#ffffff"
  accent: "#1f7a5a"
  ai: "#2563c9"
  red: "#d93a24"
  ruler: "#ecd08a"
  coffee: "#8a5a2b"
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
  code:
    fontFamily: "ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "12px"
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

**Creative North Star: "The engineer’s sketchbook"**

A technical sheet on graph paper, very sober, where someone has drawn a cartoon in the margin. The page is the sheet: thin rules, square corners, one typeface. The game is the cartoon: thick outlines, round shapes, bright flat colours, and faces.

**Key Characteristics:**
- Graph paper, hatched ground, ink lines: everything around the game is a drawing board.
- Two colours tell the story: green is you, blue is the AI.
- Characters with a thick dark outline, readable at the size of a thumb.
- The code of the rules scrolls behind, faint, and lights up where something happens.

## Colors

Each colour is a `light-dark()` pair in `:root` (`src/style.css`) and follows the system. The tokens above are the light values.

### Primary
- **Hand** (`accent`, #1f7a5a; dark #5cc59c): you. The hoodie’s family, a PR, your trail, the title of the panel, the focus ring.

### Secondary
- **AI** (`ai`, #2563c9; dark #78adff): it. The robot, the jet pack, the tokens left, the AI’s trail, the frame of the board during a leap, and the piles of PRs only it can reach.

### Tertiary
- **Danger** (`red`, #d93a24; dark #f0644e): bugs, conflicts, a warning, the robot’s tie. The robot itself turns from blue to dark red as it gains on you.
- **Coffee** (`coffee`, #8a5a2b; dark #d9a066): the coffee, and the bar of what is left of it.
- **Ruler** (`ruler`, #ecd08a; dark #a88a43): the mark on the ground where a meeting is about to land.

### Neutral
- **Paper** (`ground` #e4e8e3, `grid` #cfd6cf; dark #0f1412, #1c2420): the page and its squares.
- **Sheet** (`sheet` #f6f7f4, `line` #dfe5de; dark #161d1a, #222c27): the board, the panel, the buttons, and the squares of the board.
- **Listing** (`code`, #d9e1d8; dark #27332d): the code behind the game, unlit.
- **Ink** (`ink`, #1b2420; dark #e3e9e5): text, rules, outlines.
- **Muted** (`mute`, #5a6860; dark #8d9b93): labels, the sprint’s dotted line.

### Named Rules
**The Two Players Rule.** Green is the hand, blue is the AI, everywhere. A new thing that helps by hand is not blue, and the AI never does anything in green.

**The Dark Outline Rule.** Characters and things keep a near-black outline in both themes; only the scenery (ground, trails, dotted lines) changes its ink. Their own colours (skin, clothes, cardboard) stay in the drawings.

## Typography

**Body Font:** Bricolage Grotesque, in 300 and 800 only, hosted with the game
**Code Font:** the monospace of the system

**Character:** a very light text against very heavy words, nothing in between.

### Hierarchy
- **Title** (800, 1.5 to 2.5rem): the name of the game.
- **Verdict** (800, 1.75rem, `accent`): the first line of the panel, such as "Replaced by the AI".
- **Figure** (800, 1.5rem, tabular): PRs, total, best.
- **Body** (300, 1rem): the panel’s sentence, the buttons.
- **Label** (300, 0.875rem, `mute`): what a figure counts.
- **In the scene** (800, 13 to 14 units): signs, speech bubbles, what a bonus did.
- **Code** (12 units): the listing, set to a grid of 8 by 16 units.

## Layout

Three rows fill the window: the name and the figures, the board, the seed and the buttons. The width stops at 70rem. The page itself does not scroll, on phones upright or on their side.

At least 480 units of the course are in view, and the ground line sits at 76% of the height. The player stands 125 units from the left edge: far enough for the robot to fit behind, close enough to see ahead.

- **40rem and below:** the figures go under the name, the buttons under the seed.

### Named Rules
**The Still Board Rule.** The board never changes size during a run. The buttons that hide keep their room.

**The Forty-Four Rule.** Every button offers at least 2.75rem (44px) both ways. The board itself is one button.

## Elevation & Depth

Flat. No shadow on the page: the sheet is lighter than the paper, and a 2px ink line does the rest. In the drawings, each thing has one band of shade below and one of shine above.

The only light is the AI’s: a halo around the player while it flies, a 3px `ai` line around the board. The red glow on the left edge says it is close.

## Shapes

- **Page:** square corners, 2px ink lines.
- **Drawings:** round corners and round line ends, 2 units of outline, thinner for details.
- **Limbs:** one path drawn twice, a wide outline then the cloth. Arms and legs have two bones; `bend` finds the joint.
- **Ground:** a 2.5-unit line over 45° hatching, as on a section drawing.

## Components

### Board
The sheet, framed in ink. During a leap, the frame turns `ai`.

### Panel
A framed note at the top of the board: a verdict, then one sentence. It never catches a press.

### Buttons
Square, framed, on `sheet`; `hover` when pointed at. The keyboard adds a 3px `accent` outline, 3px away.

### Characters
- **The player:** glasses, messy hair, green hoodie. Types while running, throws the arms up in a hop, flies like a superhero in a leap. Sweats when the robot is close or the tokens are low.
- **The AI:** a screen, two slanted eyes, a red tie. It smiles from afar; its eyes narrow, its teeth and claws come out as it gains.
- **The vibecoder:** purple shirt, cap, wand, hovering scooter.
- **The C-level:** suit, silver hair, never leaves the flying armchair.

### Obstacles
On the ground to be jumped, or hanging from above to be passed under. The drawing fills its box in the rules, bar a few flames.

### Bonuses and traps
The same size and height as a PR, so that telling them apart is part of the game. A trap always gives itself away: the R the wrong way round and sparkles for a hallucinated PR, a warning sign for the pile of pages.

### The listing
The source of the rules, drawn faint. It lights up in rings around what happens, by whole characters, scrambled first: green by hand, blue by the AI, red for a trap.

### Motion
- **Loops** (flames, sparks, wheels, bobbing): `transform` and `opacity` only, during a run only.
- **Light in the listing:** 1s. **Ring of a leap:** 0.5s.
- **Tokens spent:** small coins tossed around the player, then sucked into the robot’s mouth.

### Named Rules
**The Rest Rule.** Before a run, paused or over, nothing moves. "Reduce motion" removes the loops, the ring, the flying coins and the scrambled code.

## The other styles

The "Style" list of the footer redraws the scene, and nothing else: the page around it, the boxes, the signs and the words stay the same. Green is the hand and blue the AI everywhere.

**What they share**
- **Whole pixels, no smoothing.** The pixel is a whole number of the screen’s, and the course slides as one.
- **Day and night** follow the system. The backdrop stays paler than the game, and nothing in it looks like an obstacle or a PR.
- **The code** shows only when it lights up, around a PR taken or a leap: characters on dark squares that hide the backdrop, in the rings and colours of the sketch. Any new style keeps it.
- **"Reduce motion"** also stills the backdrop, the ghosts of a leap and the sparks of a merge.

**16-bit:** a valley of striped hills, palms and giant chips, by the water.
- About 320 pixels across, 512 colours, four flat tones for each shape, a dark line around it.
- Nothing is half-clear or blown up, and only the player leans, a few steps at a time. One pixel in two does for shadows, ghosts and warnings.
- Letters of its own, 5 by 7 dots (`font.ts`).

**32-bit:** a pier, a city across the water.
- About one pixel for one unit, 15-bit colours with a 4 by 4 dither, six tones lit from the top left.
- Water drawn line by line, light added to what is behind.

**Low poly:** a walkway high above a city.
- Corners snapped to whole pixels, textures bent by the lack of perspective correction, flat light, no outline.
- What is at depth 0 lands where the sketch draws it: depth is added around the game, never to a box of the rules.

The sprites of the first two are the drawings of the sketch. For them only, `--solid` fills in `src/style.css` what the sketch leaves hollow or draws too dark, and `--tube` gives volume to what is a line there.

## Do's and Don'ts

### Do:
- **Do** draw in the rules’ units, and keep to the rules’ boxes.
- **Do** use the variables of `:root` for any colour that already has a name.
- **Do** give what is good and what is bad different shapes, not only different colours.
- **Do** look at every drawing in light and in dark, and at the size of a phone.
- **Do** write jokes that fit in a speech bubble.

### Don't:
- **Don't** use blue for the player or green for the AI.
- **Don't** add an image file to the game: drawings are SVG in `src/art.ts`, the other styles are drawn by code.
- **Don't** round the corners of the page or give it shadows: that is for the cartoon.
- **Don't** add a third weight of the typeface.
- **Don't** put a real brand, product or person in the scene.
