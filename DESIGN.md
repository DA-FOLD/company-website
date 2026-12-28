---
name: DA FØLD
description: Custom software engineering and consulting for mid-sized companies. The site is one folded sheet that opens into clarity.
colors:
  fold-teal: "#137395"
  fold-teal-light: "#34A7AC"
  fold-ink: "#06242F"
  fold-green: "#B2D458"
  fold-green-line: "#6E9A26"
  fold-green-deep: "#446C16"
  fold-pink: "#F27BA5"
  fold-pink-deep: "#B8295E"
  paper: "#F4F2EC"
  paper-shade: "#E9E6DD"
  crease: "#D9D6CC"
  ink-muted: "#4A5A60"
  paper-on-ink: "#F4F2EC"
  ink-text-muted: "#B9C7CB"
  ink-line: "#3C5A64"
  ink-line-hover: "#6F8A92"
  ink-placeholder: "#7F969D"
  ink-error: "#F0B4A0"
  ink-foot-text: "#8FA5AB"
  ink-foot-line: "#16404D"
typography:
  display:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontSize: "clamp(2.75rem, 6vw + 1rem, 6rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.015em"
  heading:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontSize: "clamp(1.75rem, 2.5vw + 1rem, 2.75rem)"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.02em"
rounded:
  none: "0px"
  hairline: "2px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "32px"
  xl: "64px"
  panel: "clamp(64px, 10vw, 160px)"
components:
  button-primary:
    backgroundColor: "{colors.fold-teal}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "18px 28px"
  button-primary-hover:
    backgroundColor: "{colors.fold-ink}"
    textColor: "{colors.paper}"
  button-on-ink:
    backgroundColor: "{colors.fold-teal-light}"
    textColor: "{colors.fold-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "18px 28px"
  input-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.fold-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "14px 0"
  panel-face:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.fold-ink}"
    padding: "{spacing.panel}"
  panel-back:
    backgroundColor: "{colors.fold-ink}"
    textColor: "{colors.paper-on-ink}"
    padding: "{spacing.panel}"
---

# Design System: DA FØLD

> **Status: pre-build.** This file records the chosen direction ("The Fold") and the token set decided before the SvelteKit rebuild. Once the first page is built and reviewed, it gets refreshed from the real build. Two inputs are still pending: the **brand manual hex codes**, to check against the logo colors, and the **typography rule**. The fonts below are provisional until that rule arrives.

## Overview

**North star: The Fold.** The site is one sheet of heavy, uncoated paper, like the proposal folder an executive is handed across a table. It is folded accordion-style into panels. As the visitor scrolls, each panel opens flat. Every panel is one fold of the sheet, and the crease between panels is the only divider the site uses.

The idea carries the promise without claiming anything we can't prove yet: operations arrive *folded*, tangled, over-complicated and hidden in the creases, and DA FØLD opens them out until they are flat and legible. The logo already says this. It's a folded shield, with a `#06242F` shade multiplied over the turn of the paper. The site shades its creases in exactly the same way.

Key characteristics:
- One object, seen once, at one scale. A single sheet, never a stack of cards.
- Paper is the ground. Deep teal is the ink. `fold-ink` is the back of the sheet.
- Credibility through craft: tight type, honest copy, no invented proof.

## Colors

All colors come from the logo (`brand/dafold-logo.svg`), plus a green and a pink chosen by the founders, each with one job. The palette is deliberately small.

### Primary
- **Fold Teal** `#137395`: the ink. Used for primary actions, links, panel numbers and key words. It passes WCAG AA as text on paper (about 4.8:1).

### Secondary
- **Fold Teal Light** `#34A7AC`: the lit side of the fold. Use it **only on `fold-ink`** (about 5.6:1) for actions and highlights. Never put it on paper as text, where contrast is only about 2.6:1.

### Accent
Pink is where work is stuck, green is where it runs straight, and neither is ever decoration.
- **Fold Green** `#B2D458`: only on `fold-ink` (about 9.6:1). The word "unfolded." and the accent strand on ink.
- **Fold Green Line** `#6E9A26`: the accent strand on `paper` (3:1). Lines of 2px or more, never text.
- **Fold Green Deep** `#446C16`: green text on `paper` (about 5.5:1). The number of the step being read, "running again", and the way round the fault on the example map.
- **Fold Pink** `#F27BA5`: only on `fold-ink` (about 6.3:1). The accent strand while it is in the brain and the scramble.
- **Fold Pink Deep** `#B8295E`: on `paper` (about 5.3:1). The stuck points in the consulting drawing and the example map. Words always say "stuck" too, because not everyone can tell pink from green.

### Neutral
- **Fold Ink** `#06242F`: body text on paper, and the ground of the back panel and footer.
- **Paper** `#F4F2EC`: the sheet. Warm and uncoated. Never pure white.
- **Paper Shade** `#E9E6DD`: the far side of a crease while a panel is still opening.
- **Crease** `#D9D6CC`: fold lines and form underlines.
- **Ink Muted** `#4A5A60`: secondary text on paper (about 6.4:1).

### Named Rules
- **The Stuck and Straight Rule.** Pink only marks what is tangled or stuck, green only what runs straight. Neither goes on buttons, links, form fields, errors, the logo or backgrounds.
- **The Logo Rule.** Apart from the green and the pink, no color enters the site that isn't in the logo or derived from paper. No purple, no gradients across sections, no status rainbow.
- **The Lit-Side Rule.** `fold-teal-light` lives only on `fold-ink`.
- **The Gradient Rule.** The teal gradient from `#34A7AC` to `#137395` belongs to the logo mark alone and is never used as a background.

## Typography

Provisional until the brand typography rule is supplied.

- **Display and headings:** *Instrument Serif*, weight 400. A printed-document voice. Large, tight and calm.
- **Body:** *Instrument Sans*. Plain, readable and modern, and it pairs with the serif by design.
- **Labels, buttons and form labels:** *Instrument Sans* 500, tracked +0.02em. There is no monospace on the marketing site, because mono there would be a costume. JetBrains Mono stays in the CRM.

### Hierarchy
1. Display: one per panel at most. The panel's single claim.
2. Heading: supporting statements inside a panel.
3. Body: 60 to 70 characters per line at most.
4. Label: buttons, form labels and navigation.

### Named Rules
- **One Display Rule.** One display line per panel. If a panel needs two, it is two panels.
- **The Ø Rule.** Always write **DA FØLD** with the Ø, including in the page title, meta tags and alt text.

## Layout

- The page is a vertical sequence of **panels**, each at least one viewport tall on desktop. Panel padding uses `spacing.panel`.
- Seven panels make the first sheet: **01 Cover** (the problem and the primary action), **02 What we do** (software engineering and consulting), **03 How we work**, **04 The map you keep** (a made-up example), **05 Who's behind it** (anonymous, on `fold-ink` to break the run of paper), **06 Fair questions** (the objections a buyer has, answered only with what the site already promises) and **07 Back of the sheet** (the contact form, on `fold-ink`).
- Content sits on a 12-column grid with generous left alignment. Text never centers across the full width.
- The **Cover** is on `fold-ink`, like the contact panel, so the page opens and closes on the back of the sheet. Seven lines flow in under the words, climb through the stem of a brain and draw it. The brain gets scrambled, then the lines pull straight along the mark. All of them keep the curve and stop at the stem, so the lines that lead in run straight through it. Those lines then flow into the mark, the outer edge closes the silhouette, and the mark becomes the still, solid logo with nothing attached. It plays once, in under five seconds. Clicking the mark switches between solid and drawn with its lines. There is no glow and no hover effect.
- On **phones** the same lines fall down the right margin, turn under the drawing and rise into it. The order is headline, button, drawing, words, so the drawing is on the first screen.
- **How we work** drafts the mark beside the four steps as the reader scrolls: Listen rules the guides, Map draws the outline, Build fills it, Hand over finishes it. The number of the step being read is green. Below 960px the drawing stays pinned under the bar while the steps pass beneath it. The panel has no fold effect, so only one thing moves at a time.
- **What we do** gives each offer one small line drawing in the same hand, and both run in a loop while they are on screen. Three systems join into one line, and news entered in one reaches the others, each taking its turn; pressing a name sends it from there. Work runs along a process and crowds where the line is knotted, then the knot opens and it runs evenly; pressing the drawing opens or ties it. A small "Pause" at the foot of the first drawing stops both. They illustrate the idea and never stand in for client work.
- **The map you keep** shows what the second step leaves behind: one order, from email to invoice, on one ruled sheet. The process is a teal line with six stops, a pink knot where orders pile up, a dashed green line for the fix, and three notes: fix first, then, leave alone. It lies down on wide screens and stands up below 960px, and nothing on it moves. It always says "An example we made up, not a client" on the sheet itself. It carries no figures.
- **Strands from the sides.** After the cover, the seven lines come back as separate surprises with calm between them. First, beside "Two ways we help.": one open curve that runs down from under the cover and away to the right. Second, the big one: in from the right under the example map, round "Small, on purpose." and out to the right above "Fair questions." Third, wide screens only: in from the left beside the form, round, and back. They are never one line down the whole page, never touch the cover or the footer mark, and always pass under the words. They follow scrolling in both directions and stop where the reader stops, never leave before they are fully drawn, and take between one and a half and three seconds at the least. One strand is `--strand-accent` from end to end and never changes at a crease. Reduced motion shows them in place.
- **The same strand on the cover.** One thread of the hero drawing comes in green, turns pink where it leaves the stem for the brain, and stays pink through the scramble. As it is pulled straight the green runs up it from the stem to the tip, never recolouring all at once. It melts into teal once it stands straight, just before the lines close up. The solid mark is only ever teal; when a click brings the lines back, the one that leads in is green up to the last bend and fades to teal where the stem begins. `--strand-accent` and `--strand-tangled` in `src/app.css` set the two colours.
- **The icon** (tabs, search results, home screens) is the mark on a square of fold ink, so it holds its own at 16px. All sizes in `static/` are made from `brand/dafold-logo.svg`.
- On phones the bar shows its button only after the cover's own button has left the screen.
- The **Footer** mirrors the cover. A little cube rolls along the ribbon of the mark at the mark's own angle, unfolding it tile by tile in one unbroken trip, settles into the last gap, rests, and rolls back to fold it all up again. It is a nod to the start-up screens of old games consoles; it borrows no logo, colour or sound from them. It only runs on screen, and pressing it holds it still.
- Each crease carries printer's fold marks: short 14px ticks at both page edges. There are no panel numbers. The only numerals are the four steps of "How a project unfolds", where the order matters.
- Breakpoints: 640px, 960px and 1280px. Below 960px the fold animation turns off, and panels stack flat, separated by drawn creases.

## Elevation & Depth

There are no card shadows. The only depth is the **crease**: while a panel is still folded, a linear shade of `fold-ink` at 0 to 18% opacity, blended with multiply, runs along the fold line. This is the same treatment the logo uses on its fold. Once a panel is flat, the crease reduces to a 1px `crease` line.

### Named Rules
- **No Floating Rule.** Nothing hovers above the paper. There are no drop shadows, glass blur or floating cards.

## Shapes

Square corners throughout (`rounded.none`). It's paper, and it is cut, not molded. `rounded.hairline` is reserved for focus rings.

## Components

### Buttons
- **Primary:** square, `fold-teal` with paper-colored text, in a sentence-case label. On hover it darkens to `fold-ink`, and an arrow nudges 4px.
- **On ink:** on the back panel the primary button becomes `fold-teal-light` with `fold-ink` text.
- Every page has one primary action: **Start a conversation**.

### Inputs / Fields
- Fields look like a form printed on the back of the sheet: no box, a 1px `ink-line` underline, and a label above. On focus the underline turns `fold-teal-light` at 2px. Errors are set in `ink-error`. They appear after an attempt to send, or when an address that was typed looks wrong, never for a field someone only passed through. Errors are written as plain sentences beneath the field, never as a red box.

### Navigation
- A thin top bar on paper: the logo mark, the **DA FØLD** wordmark, panel labels as anchor links, and **Start a conversation** at the far right. On scroll the bar stays put and gains a 1px crease line. There is no transparent hero bar over imagery.

### Fold Panel (signature component)
- Each panel enters folded at about 70–80° on the X axis, hinged at its top crease. It unfolds to flat as it crosses the viewport (scroll-driven), with crease shading that fades as the panel flattens.
- `prefers-reduced-motion`: panels render flat with creases drawn and no rotation.
- Content is fully readable and focusable in every state. The fold is decoration on the container, never on the text.

## Do's and Don'ts

### Do:
- Keep the whole site one continuous sheet. Panels flow from one into the next across creases.
- Write in plain operational language for a mid-sized company's operations lead.
- Leave honest gaps. A short "Who's behind it" panel beats invented credibility.
- Use the logo's crease shading as the single depth effect.

### Don't:
- Don't add client logos, testimonials, statistics, case studies or partner badges until they are real.
- Don't use Inter for everything, purple-to-blue gradients, icon tiles above headings, or rows of equal feature cards.
- Don't add drop shadows, rounded cards, glassmorphism or stock photos of people shaking hands.
- Don't turn the fold into a gimmick: one hinge per panel, no 3D spins, no paper-texture photos.
- Don't put `fold-teal-light` text on paper.
