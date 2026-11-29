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

## Background artwork — computational Alpine landscape

**Concept.** A personal memory, standing on a meadow above a Swiss Alpine valley, reconstructed through the visual language of a data notebook. The computational marks *are* the landscape; there is no conventional illustration underneath. It should feel handcrafted, curious and slightly imperfect, never like a polished generated wallpaper.

**Reference.** The composition comes from the owner's photograph in the Alps: overlapping ranges, a dramatic valley, rocky slopes, distant snow, open sky with clouds, a foreground meadow and a small figure looking out. The photo itself is *not* in the repo and is not traced or filtered. The silhouettes are hand-placed control points (`LAND` in `art.js`) describing the scene from memory and description. If the photo is added later, adjust those control points to match its ridgelines.

### Composition

| Layer | Computational construction |
| --- | --- |
| Sky | Clouds are mixture-of-Gaussians density curves over a short dashed baseline, filled with samples drawn under the curve |
| Far range | A faded line graph with sparse hollow data markers; snow is a sprinkle of marks under the ridge (ASCII `. : ' * ^` in dark, fine points in light) |
| Valley walls | Two steep line-graph ridges meeting in a V behind the content column; rocky slopes are elevation bars hanging from the ridge; dashed contour lines below |
| Near hills | Nested dashed contours plus a scatter of points (forest) |
| Meadow | A plotted curve with a rug of short vertical bars (grass) and a few ivory points |
| Figure | A tiny person on the right-hand knoll, facing the valley, made of a few strokes and a dot |

The valley sits behind the reading column (low terrain = calm behind text); the high walls rise into the left and right margins. Each layer erases what is behind it (depth), all ridges run past the viewport edges, and a soft horizontal mask thins everything behind the content column. The result has no edges or rectangle.

### Visual rules

- **One mark vocabulary:** line graphs with data points, bars, contours, scatter points, density curves, and sparse ASCII used only for snow. Nothing outside it, which keeps the design consistent.
- **Deliberate irregularity:** uneven vertex spacing, rocky noise, stray points, incomplete dashes. There are no labels or annotations.
- **Faded Alpine palette** (`--land-*` tokens): dusty lavender sky, dusty-blue far range, slate walls, muted greens, warm ivory snow (cool blue-grey on paper).
- **Themes:**
  - *Dark* feels like a notebook or terminal: ASCII snow, full-weight lines.
  - *Light* feels like pencil on paper: point snow, thinner lines with a faint second pencil pass, darker figure.

### Animation — animate the data

- **What moves:** ridge vertices fluctuate by about a pixel, elevation bars and grass change height, contour levels drift, cloud mixtures shift their means, widths and weights, and snow marks slowly appear and disappear.
- **What stays fixed:** the silhouette never changes and nothing translates, rotates or scales.
- **Pacing:** signals are slow sines with incommensurate frequencies, and each visit starts at a random moment, so there are no visible loops or resets.

### Rendering & performance

One full-viewport `<canvas>` in `.art` (`aria-hidden`, `pointer-events: none`), drawn with the 2D API. No libraries.

- **Rebuilds:** geometry is rebuilt on resize.
- **Frame rate:** frames render at about 24fps, and `requestAnimationFrame` stops when the tab is hidden.
- **Reduced motion:** `prefers-reduced-motion` renders a single still frame.
- **Theme changes** re-read the CSS tokens.
- **Cost:** a few thousand primitives per frame. The page holds 60fps in headless Chromium.

### Tuning

| To change | Edit |
| --- | --- |
| Shape of the scene | `LAND` control points, `CLOUDS`, `FIGURE_X` in `art.js` |
| Marks / density | `render()` arguments (alpha, contour levels, marker frequency, scatter counts) and the draw functions |
| Motion amount / speed | `wob()` (vertex wobble), the `sin(t * …)` terms in `contours`, `cloud`, `snow` |
| Colours, line weight, overall opacity, text-column thinning | `--land-*`, `--land-weight`, `--land-mask`, `--art-opacity` in `styles.css` |

## Decisions

- **No framework or build step.** The site is small; plain files deploy to Vercel unchanged and are easy to read.
- **Content in `content.js`, rendered by `app.js`.** One place to edit content, separate from markup, styling and artwork.
- **Hash routing in a single page.** Only the content area changes on navigation, so name/nav/theme never re-render or shift.
- **Reserved nav column, mirrored on the right.** Content is centred and never moves when the nav toggles.
- **Experience detail replaces the list in place** (`#experiences/<id>`) rather than opening a modal: it feels like turning a page in the same archive, is linkable, and keeps the back button meaningful.
- **Projects kept as a full list** (not click-through) in this version. They share the index/hairline styling with Experiences; a structural redesign is a future option.
- **Procedural canvas, not an image or SVG.** Continuous data-driven animation is simplest to draw per frame; the landscape is resolution-independent and theme-aware via CSS tokens, and stays independent of content.
- **Hand-placed control points + noise, not random terrain or image tracing.** Keeps the recognisable shape of the remembered place while the noise supplies rock and irregularity.
- **No theme persistence.** Still an open decision in `SPEC.md`.

## Future directions (not implemented)

Exploratory only — none of these are requirements.

- Refine the ridgelines against the reference photograph.
- Time-of-day palettes, or weather (cloud density) as a slowly varying parameter.
- Gentle interactivity (e.g. the cursor perturbing nearby data points).
- More expressive page transitions; per-page camera framing of the same landscape.
- Projects detail views and interactive demos.
- Remembered theme preference; a dedicated mobile navigation design.
