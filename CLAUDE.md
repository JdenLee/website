# CLAUDE.md

Personal portfolio website for Jayden Lee. A calm, minimal personal space — part professional portfolio, part editorial site, part quiet computational art piece. Hosted on Vercel from the GitHub repo `JdenLee/website` (branch `main`).

**`SPEC.md` is the source of truth** for what the site should do and look like. `docs/design.md` records the visual identity and design decisions. If you change behaviour or design, update those documents in the same change; if code and spec disagree, ask rather than silently picking one.

## Stack & commands

- Plain static HTML/CSS/JS. **No framework, no build step, no dependencies, no package.json.** Keep it that way unless a change clearly needs more.
- Fonts: IBM Plex Sans + IBM Plex Mono from Google Fonts (`index.html`).
- Run locally: open `index.html` directly in a browser, or serve the folder with any static server (e.g. `python3 -m http.server`).
- Deploy: push to `main`; Vercel serves the repo root as-is (no config file).
- There are no tests or linters. Verify by rendering the site at ~1440, ~1024 and ~390px widths: all four scenes in both themes, transitions between pages (incl. rapid redirects and theme switches mid-transition), reduced motion, and foreground readability. `node --check *.js` catches syntax errors.

## Files

| File | Responsibility |
| --- | --- |
| `index.html` | Static shell: name toggle, theme switch, nav, empty page sections, art layer. Rarely needs editing. |
| `content.js` | **All content** (`window.SITE`): name, profile, experiences, projects, contact. Edit content here only. |
| `app.js` | Renders `content.js` into the sections, hash routing, nav toggle, theme switch, focus/scroll handling. |
| `art.js` | Continuous computational landscapes (four scenes + morphing transitions) on a canvas (`window.Art.show(page)`). Purely decorative. |
| `styles.css` | Design tokens (colours per theme, fonts, layout sizes), layout and all styling. |
| `SPEC.md` | Product/design specification. |
| `docs/design.md` | Visual identity, artwork vocabulary, design decisions, future directions. |
| `docs/reference.png` | Concept reference for the four scenes and the transition storyboard. |
| `docs/references/` | Licensed photo references used for tracing scenes. |
| `studio/` | Standalone scene studies (traced geometry + preview pages), built before integration. |
| `README.md` | Overview, running locally, how to update content. |

## Architecture & behaviour to preserve

- **Fixed layout**: `html/body` never scroll. Only `<main id="content">` scrolls. Name (top-left), nav (left, vertically centred), theme switch (top-right) stay put.
- **Name = nav toggle** (`#name-toggle`, `aria-expanded`). Collapsed nav uses `visibility: hidden` so hidden links are not focusable. Nav state persists across page changes.
- **Reserved nav column**: `--nav-width` is always reserved (and mirrored on the right above 1100px) so content is centred in the viewport and never moves when the nav toggles. Below 720px the nav becomes a horizontal row in the header band.
- **Routes**: `#home`, `#experiences`, `#experiences/<id>`, `#projects`, `#contact`. Unknown hashes fall back to Home / the experience list. Placeholder links use `href="#"` and are intercepted so they don't change route.
- **Experiences**: list of clickable rows → detail view in the same section. Back link and `Escape` return to the list, restoring scroll position and focus.
- **Themes**: `data-theme="dark|light"` on `<html>`; dark is the default (`#161616` background); no persistence (intentionally left open). All colours are CSS custom properties in `styles.css` — never hard-code colours elsewhere.
- **Background** (`art.js`): **continuous computational landscapes**, one canvas in `.art` (`aria-hidden`, `pointer-events: none`). Each page is a place built only from data-viz marks:
  - Home: Swiss Alpine valley (owner's photo)
  - Experiences: Bruges canal
  - Projects: Crater Lake
  - Contact: Matterhorn and Zermatt

  Scenes compile into shared pools (lines resampled to `M` vertices, points, bars, glyphs), padded and sorted so element *i* maps across all scenes. `Art.show(page)` morphs any scene into any other via an abstract ribbon state (sine-curve bundle plus histogram, as in the storyboard in `docs/reference.png`) with a positional sweep, and snapshots mid-transition state on redirects. Content is horizontally centred and each scene frames it from both sides. **Artwork first:** major forms are hand-authored (ridge control points, `BRUGES_*`, `ZERMATT`, Matterhorn `cps` and `facets`); procedural code only adds texture. `#place` shows the place caption (`SITE.places`). Ambient motion animates data only. ~30/24fps, paused when hidden; reduced motion gives still scenes with instant switching. Colours live in `PALETTE` (both themes per element); visibility comes from `--art-opacity`, plus `--land-mask` for the text-column fade. Keep: recognisable places, rich but calm detail, faded distinguishable colours, readable foreground, no text-like annotations. The details and tuning table are in `docs/design.md`.

## Conventions

- Typography: IBM Plex Sans (variable, body weight 450) for names, headings, nav, body. IBM Plex Mono only for dates, indices, metadata and small labels. Avoid bold.
- Separators are 1px hairlines in `--rule`. No cards, shadows, heavy borders, gradients or icons.
- Motion is subtle (≤ 0.7s fades, small translations) and disabled under `prefers-reduced-motion`.
- Match existing code style: ES5-style IIFEs, `var`, string-built HTML with `esc()` for all content.
- Placeholder content stays clearly marked (`[Brackets]`, "Sample entries" note). Never invent real personal details, affiliations or achievements.
- Don't add pages, sections or features beyond `SPEC.md`. Future ideas belong in `docs/design.md` → *Future directions*.

## Artwork workflow (current — scenes are being rebuilt)

The procedurally composed scenes in `art.js` were judged not good enough ("mathematical primitives arranged into approximate landscapes"). Scenes are now rebuilt **one at a time, artwork first**, in `studio/`, and only integrated into the site after the owner approves each one:

1. Choose a real reference photo (freely licensed). Store it in `docs/references/` and credit it in `docs/design.md` and on the study page.
2. **Trace** the major geometry by hand into a scene file in that photo's pixel space: outlines, gables, chimneys, windows, towers, boats. Don't approximate architecture or silhouettes with noise or generic functions.
3. Procedural code adds only **secondary** computational texture inside the traced shapes (brick dashes, tile dots, timber studs, stone courses), plus water signals, reflections resampled from the traced outlines, and ambient animation.
4. Preview it standalone (`studio/<scene>.html`: no site UI, a toggle to overlay the reference photo, a theme toggle).
5. Integrate it into `art.js` (shared pools and transitions) only after approval.

Status: **Bruges** (`studio/bruges.js`, `studio/bruges.html`) is the proof of concept and is awaiting approval. Home, Crater Lake and the Matterhorn still use the old `art.js` scenes; don't rebuild them until Bruges is approved. Don't hand-tune the old `art.js` scenes further.