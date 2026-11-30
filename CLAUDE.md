# CLAUDE.md

Personal portfolio website for Jayden Lee. A calm, minimal personal space — part professional portfolio, part editorial site, part quiet computational art piece. Hosted on Vercel from the GitHub repo `JdenLee/website` (branch `main`).

**`SPEC.md` is the source of truth** for what the site should do and look like. `docs/design.md` records the visual identity and design decisions. If you change behaviour or design, update those documents in the same change; if code and spec disagree, ask rather than silently picking one.

## Stack & commands

- Plain static HTML/CSS/JS. **No framework, no build step, no dependencies, no package.json.** Serve over HTTP for the full background (see *Background*). Keep it that way unless a change clearly needs more.
- Fonts: IBM Plex Sans + IBM Plex Mono from Google Fonts (`index.html`).
- Run locally: open `index.html` directly in a browser, or serve the folder with any static server (e.g. `python3 -m http.server`).
- Deploy: push to `main`; Vercel serves the repo root as-is (no config file).
- There are no tests or linters. `node --check *.js` catches syntax errors. Verify by rendering at ~1440 and ~390px widths: all four sections (direct links and rapid switching), back/forward, reduced motion, foreground readability.
- `.vercelignore` keeps `work/`, `wireframes-v3/`, `docs/` and Markdown files out of the deployment.

## Files

| File | Responsibility |
| --- | --- |
| `index.html` | Static shell: name toggle, theme switch, nav, empty page sections, art layer. Rarely needs editing. |
| `content.js` | **All content** (`window.SITE`): name, profile, experiences, projects, contact. Edit content here only. |
| `app.js` | Renders `content.js` into the sections, hash routing, nav toggle, theme switch, focus/scroll handling. |
| `editor.html` | Local visual editor for `content.js`: forms + live preview of the real site (via `window.App.rerender()` in `app.js`); saves with the File System Access API or downloads. Not deployed. |
| `art.js` | **Background** (`window.Art.show(page)`): mounts the wireframe renderer, loads scene graphs, fit, fallback. |
| `wireframe-renderer.js` | The v3 canvas renderer (morph transitions + ambient loop), from `wireframes-v3/`. |
| `assets/scenes/` | The four scene graphs (`.json`) and static SVG fallbacks. |
| `styles.css` | Design tokens (colours per theme, fonts, layout sizes), layout and all styling. |
| `SPEC.md` | Product/design specification. |
| `docs/design.md` | Visual identity, background architecture, tuning guide, decisions. |
| `docs/references/` | The original wireframe reference images. |
| `wireframes-v3/` | The current asset pack (reference only; not deployed). `work/` holds an older pack. |
| `README.md` | Overview, running locally, how to update content. |

## Architecture & behaviour to preserve

- **Fixed layout**: `html/body` never scroll. Only `<main id="content">` scrolls. Name (top-left), nav (left, vertically centred), theme switch (top-right) stay put.
- **Name = nav toggle** (`#name-toggle`, `aria-expanded`). Collapsed nav uses `visibility: hidden` so hidden links are not focusable. Nav state persists across page changes.
- **Reserved nav column**: `--nav-width` is always reserved (and mirrored on the right above 1100px) so content is centred in the viewport and never moves when the nav toggles. Below 720px the nav becomes a horizontal row in the header band.
- **Routes**: `#home`, `#experiences`, `#experiences/<id>`, `#projects`, `#contact`. Unknown hashes fall back to Home / the experience list. Placeholder links use `href="#"` and are intercepted so they don't change route.
- **Experiences**: list of clickable rows plus a detail pane in the same section (`.exp`, `.exp-list`, `.exp-detail`). At 1200px and wider, opening one (`#experiences/<id>`) slides the list left and shows the detail beside it (split view). Switching experiences keeps the list in place, clicking the open row again, Close, or `Escape` closes it, and the detail pane is sticky with its own scroll. Below 1200px the detail replaces the list, and the back link restores scroll position and focus.
- **Themes**: `data-theme="dark|light"` on `<html>`; dark is the default (`#161616` background); no persistence (intentionally left open). All colours are CSS custom properties in `styles.css` — never hard-code colours elsewhere.
- **Background**: one wireframe scene SVG per page. See *Background* below. `#place` shows the place caption (`SITE.places`).

## Conventions

- Typography: IBM Plex Sans (variable, body weight 450) for names, headings, nav, body. IBM Plex Mono only for dates, indices, metadata and small labels. Avoid bold.
- Separators are 1px hairlines in `--rule`. No cards, shadows, heavy borders, gradients or icons.
- Motion is subtle (≤ 0.7s fades, small translations) and disabled under `prefers-reduced-motion`.
- Match existing code style: ES5-style IIFEs, `var`, string-built HTML with `esc()` for all content.
- Placeholder content stays clearly marked (`[Brackets]`, "Sample entries" note). Never invent real personal details, affiliations or achievements.
- Don't add pages, sections or features beyond `SPEC.md`. Future ideas belong in `docs/design.md` → *Future directions*.

## Background

Source pack: `wireframes-v3/` (manifest, `preview.html`, renderer, README, validation). It isn't deployed (`.vercelignore`).

| Page | Scene key (`assets/scenes/<key>.json` + `.svg`) |
| --- | --- |
| Home | `home-alpine-peaks` |
| Experiences | `experiences-canal-city` |
| Projects | `projects-crater-lake` |
| Contact | `contact-matterhorn-village` |

- **`wireframe-renderer.js`:** the v3 renderer. It draws a scene's vertex/edge graph on one persistent canvas, morphs between scenes and runs the ambient loop. The only site change is an optional `mount(canvas, { fit })` hook; everything else is as supplied.
- **`art.js`:** mounts the renderer with a *cover* fit and a per-scene focus x (`fx` in `SCENES`, focus y `FY`), so each subject stays in frame on narrow screens. It turns ambient on (`setAmbient(true)`) and fetches each graph on demand. The current scene stays visible while a graph loads, and a response is applied only if its section is still selected. The other graphs are prefetched after the first scene.
- **Transition (renderer):** nearby segments are paired by position, orientation and length. Matched lines travel to their destination, and extras shrink to or grow from a point, sweeping left to right over ~1.1s. An interrupted morph continues from the frame on screen.
- **Ambient (renderer):** a subtle vertex drift plus occasional light trails along longer strokes.
- **Reduced motion:** immediate switches and static wires.
- **Fallback:** if the canvas or a graph fails to load, the matching static SVG is shown (`.art.is-static`). This happens when `index.html` is opened via `file://`, because browsers block `fetch` there. Serve the folder over HTTP to see the morphs locally.
- **Tuning:**
  - Framing: `fx` / `FY` in `art.js`.
  - Overall strength: `--art-opacity`.
  - Morph and ambient timing: constants at the top of `wireframe-renderer.js` (`MORPH_DURATION`, `CYCLE`). Prefer re-exporting from the pack over editing.
- **Scene assets are generated, not hand-edited.** `tools/clean_wireframes.py` reads the original pack (`wireframes-v3/scenes/*.json`) and the reference PNGs (`docs/references/`), removes confirmed tracing artifacts and reconnects gaps the PNG shows as continuous, then writes **both** `assets/scenes/<key>.json` and `.svg` from the same geometry. Re-run it rather than editing the files (`python3 tools/clean_wireframes.py`; needs numpy and Pillow). It removes:
  - rungs between parallel traced lines;
  - the jogs and stubs those rungs leave;
  - spurs and fragments with no PNG contrast.

  It also closes gaps only where the end points at a wire and the PNG has continuous contrast. Colours and the remaining vertex positions are unchanged. `docs/cleanup-alpine-ridge.png` shows a before/after.
- **Theme treatment** (tokens in `styles.css`):

  | Theme | Wireframe layer | Feathered backdrop | Page |
  | --- | --- | --- | --- |
  | Light | opacity .28, no filter | .86 | `#f1efe8` |
  | Dark | opacity .76, `brightness(1.58)` | .84 | `#171717` |

  - **Wireframe layer:** opacity and filter are applied once, on `.art-ink` (canvas and fallback share it).
  - **Backdrop:** `.inner::before`, one per page wrapper, behind the text and above the art. It follows the text as it wraps and scrolls; `inset-inline: -10%` at 570px or less. `.content` clips its horizontal overhang.
