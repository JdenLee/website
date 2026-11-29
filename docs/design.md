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

## Background — continuous wireframe environments

The reference images in `docs/references/` (one per page) are the visual benchmark. The architecture, rules and tuning guide are in `CLAUDE.md` → *Background*, which is kept as the single source so they aren't duplicated here.

History, for context: earlier versions used graph doodles, data-viz landscapes and a photo-traced Bruges study. All were replaced because they read as mechanical or generic. The wireframe direction keeps the "computational" identity in the medium itself: real geometry, rendered as wires, that reorganises itself.

## Decisions

- **No framework or build step.** The site is small; plain files deploy to Vercel unchanged and are easy to read.
- **Content in `content.js`, rendered by `app.js`.** One place to edit content, separate from markup, styling and artwork.
- **Hash routing in a single page.** Only the content area changes on navigation, so name/nav/theme never re-render or shift.
- **Reserved nav column, mirrored on the right.** Content is centred and never moves when the nav toggles.
- **Experience detail replaces the list in place** (`#experiences/<id>`) rather than opening a modal: it feels like turning a page in the same archive, is linkable, and keeps the back button meaningful.
- **Projects kept as a full list** (not click-through) in this version. They share the index/hairline styling with Experiences; a structural redesign is a future option.
- **Three.js with real 3D geometry.** It gives proper perspective and hidden-line removal (background-coloured occluders), and every vertex stays animatable. It's two small CDN libraries and still needs no build step.
- **Art-directed geometry.** Peaks, the caldera, buildings and the Matterhorn are placed by hand; maths only samples, triangulates, animates and morphs.
- **One camera, shared pools.** Scenes are expressed in normalised view space, so all four share a camera. Equal-size, screen-sorted pools make every pair of scenes morphable and interruptible with one code path. Zero-length padding wires grow out of and collapse into points.
- **No theme persistence.** Still an open decision in `SPEC.md`.

## Future directions (not implemented)

Exploratory only — none of these are requirements.

- Refine each environment further against its reference (Matterhorn summit, Crater Lake walls, Bruges house variety).
- Smarter correspondence (e.g. matching ridges to rooflines) so specific structures map deliberately during morphs.
- Gentle interactivity (e.g. the cursor perturbing nearby vertices).
- More places; remembered theme preference; a dedicated mobile navigation design.
