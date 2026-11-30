# Personal website

Minimal personal portfolio for Jayden Lee — Home, Experiences, Projects and Contact — set against traced wireframe scenes that morph into one another as you navigate: Alpine peaks, a canal city, Crater Lake and a Matterhorn village.

Plain HTML, CSS and JavaScript. No build step and no dependencies.

## Run locally

Serve the folder (opening `index.html` directly works but shows static scenes, since browsers block loading the scene data from `file://`):

```sh
python3 -m http.server
# then visit http://localhost:8000
```

## Deploy

The site is deployed on Vercel from the `main` branch of this repository. Vercel serves the repository root as static files; no configuration is needed. Pushing to `main` deploys.

## Updating content

### Visual editor (easiest)

1. In this folder, run `python3 -m http.server 8000`.
2. Open <http://localhost:8000/editor.html>.
3. Edit on the left. The real site previews on the right and updates as you type (Desktop/Phone and theme toggles are above the preview).
4. Click **Save to content.js** (or press ⌘S). In Chrome or Edge it writes the file directly; the first save asks you to pick `content.js` in this folder. Other browsers download the file instead; replace `content.js` with it.
5. Commit and push to publish.

Tabs: **Home** (name, profile, links), **Experiences** (add, reorder, delete; opening one shows its page), **Projects**, **Contact**, **Captions** (the bottom-left place names). The editor isn't deployed.

### By hand


Everything you'd normally edit is in **`content.js`**:

| What | Where in `content.js` |
| --- | --- |
| Name in the top-left corner | `name` |
| Home page profile | `profile` (`fullName`, `headline`, `organization`, `field`, `location`, `about`, `interests`, `links`) |
| Experiences | `experiences` — one object per entry, shown in order. `id` becomes the URL (`#experiences/<id>`); keep it unique and URL-safe. `contributions`, `skills` and `links` may be empty arrays. |
| Projects | `projects` — `name`, `category`, `technologies`, `date`, `description`, optional `points` and `links` |
| Contact | `contact` — `{ label, value, href }` |
| "Sample entries…" note | `sampleNote` — set to `''` once real entries are in |
| Place caption (bottom-left) | `places` — one label per page |

Links are `{ label, href }`. `href: '#'` marks a placeholder; external `https://` links open in a new tab. Use `mailto:` for email.

Bracketed values (`[Full Name]`) and the sample experiences/projects are placeholders.

## Project structure

```
index.html      page shell (name, nav, theme switch, empty sections)
content.js      all site content
app.js          rendering, routing, nav toggle, theme switch
art.js                 background: mounts the renderer, loads scenes, fit, fallback
wireframe-renderer.js  v3 canvas renderer (morph transitions, ambient loop)
assets/scenes/         scene graphs (.json) + static SVG fallbacks
wireframes-v3/         original asset pack (reference only, not deployed)
tools/                 clean_wireframes.py: regenerates assets/scenes from the pack
styles.css      design tokens, layout, typography
SPEC.md         specification — source of truth for behaviour and design
CLAUDE.md       context for Claude Code sessions
docs/design.md  visual identity, artwork, decisions, future directions
```

Colours, fonts and layout sizes are CSS custom properties at the top of `styles.css`. The background is documented in `CLAUDE.md` → *Background*.
