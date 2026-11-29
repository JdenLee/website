# CLAUDE.md

Personal portfolio website for Jayden Lee. A calm, minimal personal space — part professional portfolio, part editorial site, part quiet computational art piece. Hosted on Vercel from the GitHub repo `JdenLee/website` (branch `main`).

**`SPEC.md` is the source of truth** for what the site should do and look like. `docs/design.md` records the visual identity and design decisions. If you change behaviour or design, update those documents in the same change; if code and spec disagree, ask rather than silently picking one.

## Stack & commands

- Plain static HTML/CSS/JS. **No framework, no build step, no dependencies, no package.json.** Keep it that way unless a change clearly needs more.
- Fonts: IBM Plex Sans + IBM Plex Mono from Google Fonts (`index.html`).
- Run locally: open `index.html` directly in a browser, or serve the folder with any static server (e.g. `python3 -m http.server`).
- Deploy: push to `main`; Vercel serves the repo root as-is (no config file).
- There are no tests or linters. `node --check *.js` catches syntax errors. Verify by rendering at ~1440 and ~390px widths: all four sections (direct links and rapid switching), back/forward, reduced motion, foreground readability.
- `.vercelignore` keeps `work/`, `docs/` and Markdown files out of the deployment.

## Files

| File | Responsibility |
| --- | --- |
| `index.html` | Static shell: name toggle, theme switch, nav, empty page sections, art layer. Rarely needs editing. |
| `content.js` | **All content** (`window.SITE`): name, profile, experiences, projects, contact. Edit content here only. |
| `app.js` | Renders `content.js` into the sections, hash routing, nav toggle, theme switch, focus/scroll handling. |
| `art.js` | **Background** (`window.Art.show(page)`): shows the page's scene SVG, crossfades on navigation, ambient loop via CSS. |
| `assets/scenes/` | The four approved scene SVGs — the only artwork shipped with the site. |
| `styles.css` | Design tokens (colours per theme, fonts, layout sizes), layout and all styling. |
| `SPEC.md` | Product/design specification. |
| `docs/design.md` | Visual identity, background architecture, tuning guide, decisions. |
| `docs/references/` | The original wireframe reference images. |
| `work/wireframe-assets/` | The full asset pack (manifest, preview, graphs, validation, extraction report). Reference only; not deployed. |
| `README.md` | Overview, running locally, how to update content. |

## Architecture & behaviour to preserve

- **Fixed layout**: `html/body` never scroll. Only `<main id="content">` scrolls. Name (top-left), nav (left, vertically centred), theme switch (top-right) stay put.
- **Name = nav toggle** (`#name-toggle`, `aria-expanded`). Collapsed nav uses `visibility: hidden` so hidden links are not focusable. Nav state persists across page changes.
- **Reserved nav column**: `--nav-width` is always reserved (and mirrored on the right above 1100px) so content is centred in the viewport and never moves when the nav toggles. Below 720px the nav becomes a horizontal row in the header band.
- **Routes**: `#home`, `#experiences`, `#experiences/<id>`, `#projects`, `#contact`. Unknown hashes fall back to Home / the experience list. Placeholder links use `href="#"` and are intercepted so they don't change route.
- **Experiences**: list of clickable rows → detail view in the same section. Back link and `Escape` return to the list, restoring scroll position and focus.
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

Approved artwork, used **as-is** (don't edit, recolour or redraw the SVGs):

| Page | File (`assets/scenes/`) |
| --- | --- |
| Home | `home-alpine-peaks.svg` |
| Experiences | `experiences-canal-city.svg` |
| Projects | `projects-crater-lake.svg` |
| Contact | `contact-matterhorn-village.svg` |

Source: `work/wireframe-assets/` (see its `manifest.json`, `preview.html` and `extraction-report.md`). The SVGs are transparent vector traces with ~3.6–5.9k paths each, viewBox 1672×941.

**`art.js`:**
- **Scene layers:** each scene is an `<img>` in its own layer inside `.art`, which has the page background colour.
- **Fit:** `object-fit: cover` covers the viewport. Each scene has a per-scene focus x (`fx` in `SCENES`) so its subject stays in frame on narrow screens.
- **Crossfade:** navigation crossfades directly to the selected scene (0.9s opacity transition). The incoming SVG is loaded and `decode()`d first; the outgoing scene stays visible until then, so there's no blank flash. During rapid switching only the latest choice is activated.
- **Preloading:** the first scene is preloaded (`<link rel="preload">`). The others load after it.
- **Ambient (CSS, `styles.css`):** a slow drift (`art-drift`, 26s) and a gentle opacity pulse (`art-pulse`, 11s), paused on inactive scenes.
- **Reduced motion:** static artwork and instant switches.

**Tuning:**
- Subject framing: `fx` in `art.js`.
- Fade duration: `.art-scene` transition.
- Ambient feel: the `art-drift` / `art-pulse` keyframes.
- Overall strength: `--art-opacity` (lower on narrow screens).

**Light theme:** the artwork is designed for a dark field. On the light background its mid-tone wires read heavier.
