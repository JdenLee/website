# CLAUDE.md

Personal portfolio website for Jayden Lee. A calm, minimal personal space — part professional portfolio, part editorial site, part quiet computational art piece. Hosted on Vercel from the GitHub repo `JdenLee/website` (branch `main`).

**`SPEC.md` is the source of truth** for what the site should do and look like. `docs/design.md` records the visual identity and design decisions. If you change behaviour or design, update those documents in the same change; if code and spec disagree, ask rather than silently picking one.

## Stack & commands

- Plain static HTML/CSS/JS. **No framework, no build step, no package.json.** The only libraries are Three.js r158 and Delaunator 5 for the background, loaded from jsDelivr in `index.html`. Keep it that way unless a change clearly needs more.
- Fonts: IBM Plex Sans + IBM Plex Mono from Google Fonts (`index.html`).
- Run locally: open `index.html` directly in a browser, or serve the folder with any static server (e.g. `python3 -m http.server`).
- Deploy: push to `main`; Vercel serves the repo root as-is (no config file).
- There are no tests or linters. `node --check *.js` catches syntax errors. Verify by rendering the site at ~1440, ~1024 and ~390px widths:
  - all four environments in both themes, and compare them against `docs/references/*.png`;
  - all 12 page-to-page transitions, rapid redirects, back and forward, and a theme switch mid-transition;
  - reduced motion and foreground readability.

  `studio/wire.html` shows each environment alone (no UI), with "hold to compare" against its reference. Headless Chromium needs `--use-gl=angle --use-angle=swiftshader` for WebGL.

## Files

| File | Responsibility |
| --- | --- |
| `index.html` | Static shell: name toggle, theme switch, nav, empty page sections, art layer. Rarely needs editing. |
| `content.js` | **All content** (`window.SITE`): name, profile, experiences, projects, contact. Edit content here only. |
| `app.js` | Renders `content.js` into the sections, hash routing, nav toggle, theme switch, focus/scroll handling. |
| `scenes.js` | **Environment geometry** (`window.Wire`): the four wireframe places as art-directed 3D (height fields + authored solids), palette, ambient amplitudes. Edit here to change what a place looks like. |
| `art.js` | **Background engine** (`window.Art.show(page)`): one persistent Three.js scene, shared pools, morph transitions, ambient animation, themes, reduced motion. |
| `styles.css` | Design tokens (colours per theme, fonts, layout sizes), layout and all styling. |
| `SPEC.md` | Product/design specification. |
| `docs/design.md` | Visual identity, background architecture, tuning guide, decisions. |
| `docs/references/` | The four wireframe reference images (the visual benchmark, one per page). |
| `studio/wire.html` | Standalone viewer for the environments (no site UI). |
| `README.md` | Overview, running locally, how to update content. |

## Architecture & behaviour to preserve

- **Fixed layout**: `html/body` never scroll. Only `<main id="content">` scrolls. Name (top-left), nav (left, vertically centred), theme switch (top-right) stay put.
- **Name = nav toggle** (`#name-toggle`, `aria-expanded`). Collapsed nav uses `visibility: hidden` so hidden links are not focusable. Nav state persists across page changes.
- **Reserved nav column**: `--nav-width` is always reserved (and mirrored on the right above 1100px) so content is centred in the viewport and never moves when the nav toggles. Below 720px the nav becomes a horizontal row in the header band.
- **Routes**: `#home`, `#experiences`, `#experiences/<id>`, `#projects`, `#contact`. Unknown hashes fall back to Home / the experience list. Placeholder links use `href="#"` and are intercepted so they don't change route.
- **Experiences**: list of clickable rows → detail view in the same section. Back link and `Escape` return to the list, restoring scroll position and focus.
- **Themes**: `data-theme="dark|light"` on `<html>`; dark is the default (`#161616` background); no persistence (intentionally left open). All colours are CSS custom properties in `styles.css` — never hard-code colours elsewhere.
- **Background**: continuous low-poly wireframe environments, one per page (Home: Swiss Alpine valley; Experiences: Bruges canal; Projects: Crater Lake; Contact: Matterhorn and Zermatt). See *Background* below. `#place` shows the place caption (`SITE.places`).

## Conventions

- Typography: IBM Plex Sans (variable, body weight 450) for names, headings, nav, body. IBM Plex Mono only for dates, indices, metadata and small labels. Avoid bold.
- Separators are 1px hairlines in `--rule`. No cards, shadows, heavy borders, gradients or icons.
- Motion is subtle (≤ 0.7s fades, small translations) and disabled under `prefers-reduced-motion`.
- Match existing code style: ES5-style IIFEs, `var`, string-built HTML with `esc()` for all content.
- Placeholder content stays clearly marked (`[Brackets]`, "Sample entries" note). Never invent real personal details, affiliations or achievements.
- Don't add pages, sections or features beyond `SPEC.md`. Future ideas belong in `docs/design.md` → *Future directions*.

## Background

**Benchmark:** `docs/references/home-swiss-alps.png`, `experiences-bruges.png`, `projects-crater-lake.png` and `contact-matterhorn.png`. These are the only artwork references.

**Rules (don't break):**
- **Wires only.** No visible filled surfaces, painted snow or water, textures, dots, particles, glow, symbols or ASCII. Colour lives in the wires: faded slate blue, ivory and warm grey for snow and ridges, sage and olive for vegetation, ochre, gold and lavender for architecture.
- **Sparse, art-directed meshes.** Never dense or CAD-like. Variable density; empty space between wires.
- **Visible but calm.** No masks or panels behind the content. Content stays centred, and the scene adapts to it.

**Geometry** (`scenes.js`):
- **Terrain:** height fields from hand-placed peaks, the caldera and meadows (authored in screen space for a 16:9 level camera with `b.S(sx, sy, depth)`). They are sampled sparsely in screen-depth space, with extra points on summits and ridges, then Delaunay-triangulated.
- **Architecture:** houses, the Belfry, bridge, boat, chalets and church are authored solids with explicit edges.
- **Hidden lines:** every surface is an occluder drawn in the background colour.
- **Wire brightness:** crease angle between adjacent faces, and fog toward the background for depth.
- **Tags:** 2 = water reflection, 3 = boat. `amp(x,y,z)` sets the ambient wave amplitude per world point (meadows and foregrounds only; buildings stay still).

**Engine** (`art.js`):
- **One scene:** each environment is converted into its own camera's view space, normalised to a common 45° field of view, so all four share one fixed camera and one Three.js scene.
- **Pools:** wires and occluder triangles go into pools padded to equal size and sorted by screen x. Padding wires have zero length, at a real wire's midpoint, in the background colour. Padding triangles are degenerate.
- **Transitions** (any page → any page):
  - each element moves source → destination with a sweep delay by screen x (direction from the nav order) and by depth;
  - endpoints are staggered, so wires stretch;
  - a depth-scaled flow field carries vertices (the swoosh);
  - occluders collapse to their centroids mid-flight, so the mesh opens;
  - colours interpolate.
- **Redirects:** `snapshot()` freezes the in-between state, so any interruption continues smoothly.
- **Ambient:** meadow and foreground waves, rippling reflections, a drifting boat and slow wire-intensity changes, all as sums of slow sines.
- **Performance:** about 30fps; the device pixel ratio is capped at 1.5.
- **Reduced motion:** still scenes and instant switches.
- **No WebGL:** the plain page background, and the site still works.
- **Colour management** is disabled, so colours match the CSS exactly. On narrow screens the camera widens.

**Tuning:**
- **Shape of a place:** its function in `scenes.js`.
- **Transition feel:** `DUR`, `SPREAD`, `STAG` and `flow()` in `art.js`.
- **Ambient:** `ambient()` in `art.js` and the per-scene `amp`.
- **Colours:** `Wire.PALETTE`. The light theme uses `LIGHT_GAIN`.
- **Add a place:** write an environment function, add it to `ENVS` and `ORDER`, and add the page.
