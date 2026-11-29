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

## Background artwork — continuous computational landscapes

**Concept.** Four personal places, one per page, reconstructed through the visual language of a data notebook, with one continuous computational environment that *reorganises itself* from place to place as you navigate. There is no illustration underneath: ridges are line graphs, facades are bars and matrices, water is signals, and so on.

| Page | Place | Built from |
| --- | --- | --- |
| Home | Swiss Alpine valley (the owner's photograph) | Rocky line-graph walls into a V; strata lines; stone scatter; hanging elevation bars; dashed contours; snow points and ASCII; a dashed-signal waterfall; teal river signal; tree-bar forests; rug-plot meadow; tiny figure; Gaussian-mixture clouds |
| Experiences | Bruges canal | Row of houses with stepped, plain and bell gables (piecewise outlines with point markers); windows as a sparse matrix of bars, some lit; the belfry (three tiers, pinnacles, spire); distant lavender skyline and spires; stone bridge with arches mirrored into circles; two boats (curve plus data points); the street mirrored into broken horizontal water signals; resampled water points |
| Projects | Crater Lake | Jagged caldera rim (Mt Scott hump) with irregular cliff bars to the water and contours; perspective lake signals (deep blue → teal) and a sparse point matrix; mirrored rim; Wizard Island as layered histograms, contour rings and a crater; the Phantom Ship; forested near rims with snags |
| Contact | Matterhorn above Zermatt | Hand-placed silhouette (hooked summit, Hörnli shoulder, sheer north face, Zmutt shoulder); zig-zag triangle mesh; Hörnli edge with hatching; dashed rock bands; snow on ledges plus ASCII; banner cloud of points; chalets with wide-eaved roofs and warm lights; church tower; forests; meadow |

The reference photograph and the concept image are **not in the repo**. Silhouettes are hand-placed control points (in each scene function in `art.js`), so they can be refined against the references later.

### One system, four states

Every scene is written with one small vocabulary (`Builder` in `art.js`) and compiles into four **pools**: `lines` (chunked and resampled to `M` vertices), `points`, `bars` and `glyphs`. Pools are padded to the same size with invisible clones of real elements, then sorted by x. Element *i* of any scene therefore corresponds to element *i* of every other scene, so **any page transforms directly into any other**. There is no chain of hard-coded pairs.

**Transition.**
- Every element interpolates from where it is now to its destination. It starts after a delay that sweeps across the screen (left→right when moving forward in the nav, right→left when moving back) plus a small depth offset.
- Lines peel vertex by vertex.
- In flight, elements are carried by a smooth vector field with a sweep drift, so the scene loosens into a flowing field of data and re-settles as the new place.
- Colour travels with the geometry. Total time is about 2.3s; the foreground never waits for it.

**Redirects.** Navigating mid-transition snapshots the current in-between state as the new source and starts again from there, with no snap-back. History navigation goes through the same path.

**Themes.** Each element carries both themes' RGB values, so a theme switch (even mid-transition) changes colour only.

**Occlusion and readability.**
- Scenes are built front-to-back. Nearer ridges are registered as occluders, so hidden lines and points are never emitted.
- Two soft `destination-out` masks thin the art behind the reading column (`--land-mask`) and around the nav.
- There is no panel and no hard edge.

### Ambient motion — animate the data

Per-element `amb` types:
1. **Jitter:** ridge, contour and bar values move by about a pixel.
2. **Water:** reflections and signals resample.
3. **Twinkle:** lights, snow and flowers.
4. **Drift:** boats, moving as a group.
5. **Sway:** clouds.

Signals are slow incommensurate sines, and each visit starts at a random time, so nothing loops visibly. Shapes stay structurally fixed.

### Palette

`PALETTE` in `art.js` defines faded natural tones per theme: dusty blue and slate for distance and water, ivory for snow and stone edges, sage and moss for vegetation, muted gold and rust for Bruges, lavender for haze. *Dark* reads like charcoal notebook art. *Light* reads like pencil and wash on paper: cool blue-grey snow, warmer inks. Overall strength is set by `--art-opacity` (lower on narrow screens).

### Performance & accessibility

- One canvas, about 2–3k primitives per frame. Same-style draws are batched into single paths.
- Rendering runs at about 30fps in transit and 24fps ambient, and pauses when the tab is hidden. The page holds 55–61fps in headless Chromium during transitions.
- Scenes are rebuilt only on resize; density scales with viewport width.
- `prefers-reduced-motion`: no ambient motion, and pages switch instantly to the new still scene.
- The art is `aria-hidden` and `pointer-events: none`.

### Tuning

| To change | Edit (`art.js` unless noted) |
| --- | --- |
| A place's shape or detail | its scene function (`home`, `bruges`, `crater`, `matterhorn`) |
| Add a place | write a scene function, add it to `SCENES`, `SEEDS` and `ORDER`, and add the page |
| Transition feel | `DUR` (per-element travel), `SPREAD` (sweep), `flow()` (field) and the amplitudes in `geomPoint` calls |
| Ambient motion | `ambient()` |
| Colours | `PALETTE` |
| Overall visibility / text-column thinning | `--art-opacity`, `--land-mask` in `styles.css` |

## Decisions

- **No framework or build step.** The site is small; plain files deploy to Vercel unchanged and are easy to read.
- **Content in `content.js`, rendered by `app.js`.** One place to edit content, separate from markup, styling and artwork.
- **Hash routing in a single page.** Only the content area changes on navigation, so name/nav/theme never re-render or shift.
- **Reserved nav column, mirrored on the right.** Content is centred and never moves when the nav toggles.
- **Experience detail replaces the list in place** (`#experiences/<id>`) rather than opening a modal: it feels like turning a page in the same archive, is linkable, and keeps the back button meaningful.
- **Projects kept as a full list** (not click-through) in this version. They share the index/hairline styling with Experiences; a structural redesign is a future option.
- **Procedural canvas, not an image or SVG.** Continuous data-driven animation is simplest to draw per frame; the landscape is resolution-independent and theme-aware via CSS tokens, and stays independent of content.
- **Hand-placed control points + noise, not random terrain or image tracing.** Keeps each place recognisable while noise supplies rock and irregularity.
- **Shared primitive pools, not per-scene animations.** Equal-size, spatially sorted pools make every pair of scenes morphable and interruptible with one code path; padding with invisible clones lets structures emerge from or merge into existing ones.
- **No theme persistence.** Still an open decision in `SPEC.md`.

## Future directions (not implemented)

Exploratory only — none of these are requirements.

- Refine silhouettes against the original photograph and the concept reference.
- WebGL rendering for denser point clouds on capable devices.
- Smarter correspondence (e.g. optimal-transport matching) so specific structures map more deliberately (peaks → gables).
- Gentle interactivity (the cursor perturbing nearby data).
- More places; time-of-day palettes.
- Remembered theme preference; a dedicated mobile navigation design.
