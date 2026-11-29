# Design notes

Visual identity, the background artwork, and the reasoning behind design decisions. Behavioural requirements live in `SPEC.md`; this document explains *how* the current design meets them and where it might go next.

## Direction

Minimal, modern, understated, subtly computational. The foreground is a quiet editorial portfolio; the background is an atmospheric drawing that rewards a closer look. Personality comes from the artwork and typographic detail, not from features.

## Typography

| Role | Face | Notes |
| --- | --- | --- |
| Name (top-left) | Plex Sans 600, 1.4rem | Reads as typography, not a logo or button |
| Page / detail titles | Plex Sans 400, 1.75rem; Home name 2.1rem | Regular weight; hierarchy through size, not boldness |
| Entry titles | Plex Sans 550, ~1.02rem | The only medium-weight text in lists |
| Body | Plex Sans 450 (variable font), 1rem, secondary colour `--text-2` | |
| Dates, indices, counts, metadata, section labels | Plex Mono 400, 0.72–0.8rem, `--muted` | Section labels are lowercase (`about`, `contributions`) |

Mono is the "instrument" voice: small, quiet, precise. It never sets body copy, which keeps the site from reading as a terminal.

## Colour

Both themes are designed separately rather than inverted.

- **Dark — charcoal.** The original neutral `#161616` background, soft white text, artwork in pale sage `#a9b8a3` with a soft chartreuse accent.
- **Light — herbarium paper.** Warm off-white `#f4f2ec`, graphite text, artwork in dark moss-graphite `#47533f` with a sepia accent `#9a5a2e`, like ink annotations on a pressed specimen sheet.

Artwork opacity is a token (`--art-opacity`): ~0.55–0.6 on wide screens, 0.3 below 1100px and 0.22 on phones, where it may sit behind text.

## Interaction

- Active nav item: full-contrast text plus a short horizontal tick (an axis tick) to its left.
- Experience rows: hairline separators; on hover/focus the index brightens and the arrow shifts 4px.
- Page changes: 0.35s fade with a 4px rise. Artwork scenes cross-fade over 0.7s. Theme changes ease colours over 0.4s.
- All motion is removed under `prefers-reduced-motion`.

## Background artwork — computational doodles

The artwork should look like **computational doodles, not polished illustrations**: as if someone plotting data and functions in a notebook noticed the results looked like plants. Slightly messy but not cluttered, simple but not generic, mathematically motivated but not over-engineered. A few clever doodles beat many elaborate ones.

Drawn by `art.js` on a single `<canvas>` behind the page (`.art`, `aria-hidden`, `pointer-events: none`).

### Rules

- **The computational structure is the plant.** It is not an ordinary plant with maths symbols added.
- **Houseplants and garden plants,** each recognisable, built from a recognisable data or ML visual.
- **Imperfection on purpose.** Hand-drawn wobble, a faint second "pencil" pass on main strokes, asymmetry, stray points, uneven spacing. No annotations, text, numbers or glyphs.
- **Composition.** Doodles grow from different edges and corners (hanging from the top, rising from the bottom, reaching in from the side) in different sizes. They are never a uniform row of equal pieces, and generous negative space is kept.
- **Readable foreground.** The artwork stays faint and in negative space; it never sits under the nav, name or theme switch.

### Animation philosophy

- **Motion comes from the computation changing,** not from moving the picture. Data arrives, values drift, distributions shift, trees get pruned. Whole plants are never rotated, swayed or scaled.
- **Slow, understated, continuous.** Signals are sums of slow sines with incommensurate frequencies, so there is no visible loop or reset. Occasional discrete events (an outlier detaching, an inference path) are randomly spaced.
- **Barely noticeable while browsing,** interesting when watched. Nothing flashes or moves fast, and not everything moves.
- **Cheap.** The canvas renders at about 30fps, pauses with the tab, and starts at a random point in time on each visit. With `prefers-reduced-motion`, it shows one still frame.

### Doodles

| Doodle | Structure | What changes |
| --- | --- | --- |
| Pothos | A line graph hanging from a small axis; hollow markers at data points; small curved leaves on some points | New data points enter at the top and the vine slides down; leaves emerge at the top and fade at the tip |
| Cactus | A bar chart: adjacent bars form the trunk; floating (waterfall) bars joined by sideways bars form the arms | Each bar's value drifts, so the cactus grows and contracts |
| Dandelion | A 2D scatter (two marker classes) with its dashed 2σ covariance ellipse and an accent mean point | Points jitter; an outlier occasionally detaches and drifts away, and its slot slowly refills; the ellipse refits live |
| Willow | Branches are loss curves turned sideways: epochs run down, loss runs out, so the curves droop | τ and mini-batch noise drift, as if each branch keeps retraining |
| Lavender | Florets are small violin plots along each stem | Each distribution's spread and centre shift |
| Fern | The same branching rule at three scales (fractal recursion), with a fiddlehead spiral | The curl drifts and the deepest iteration fades in and out |
| Monstera | A heatmap clipped to a leaf; missing cells form the slits and holes | Heat values flow slowly across the leaf |
| Bonsai | A decision tree in a shallow pot; split nodes as small circles, leaf nodes as small box clusters | Young splits are slowly pruned and regrown; a sample occasionally travels root → leaf and lights its leaf |

### Scenes

| Page | Doodles |
| --- | --- |
| Home | Two pothos vines hanging top-right, a dandelion bottom-right, a cactus bottom-left |
| Experiences | A willow reaching in from the right edge, lavender bottom-left |
| Projects | A monstera leaf reaching in from the right edge, a fern bottom-left |
| Contact | A bonsai bottom-right, a pothos hanging top-right |

Below 720px wide, doodles marked `wide` (bottom-left and top-right ones) are skipped. Scenes cross-fade when the page changes. To change a scene, edit `SCENES` in `art.js`; each doodle is a small, self-contained function.

## Decisions

- **No framework or build step.** The site is small; plain files deploy to Vercel unchanged and are easy to read.
- **Content in `content.js`, rendered by `app.js`.** One place to edit content, separate from markup, styling and artwork.
- **Hash routing in a single page.** Only the content area changes on navigation, so name/nav/theme never re-render or shift.
- **Reserved nav column, mirrored on the right.** Content is centred and never moves when the nav toggles.
- **Experience detail replaces the list in place** (`#experiences/<id>`) rather than opening a modal: it feels like turning a page in the same archive, is linkable, and keeps the back button meaningful.
- **Projects kept as a full list** (not click-through) in this version. They share the index/hairline styling with Experiences; a structural redesign is a future option.
- **Procedural canvas, not image files or SVG.** Continuous data-driven animation is simplest to draw per frame; colours are read from CSS tokens on theme change, so the artwork stays theme-aware and independent of content.
- **No theme persistence.** Still an open decision in `SPEC.md`.

## Future directions (not implemented)

Exploratory only — none of these are requirements.

- More doodles (e.g. string-of-pearls as a time series, succulents as radar charts, ivy as a random walk).
- Gentle interactivity (e.g. hovering near a doodle nudges its data).
- More expressive page transitions.
- Per-experience or per-project doodles.
- Projects detail views and interactive demos.
- Mathematical or scientific visualisations as content.
- Remembered theme preference; a dedicated mobile navigation design.
