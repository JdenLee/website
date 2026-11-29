# Personal website

Minimal personal portfolio for Jayden Lee — Home, Experiences, Projects and Contact — set inside one continuous computational landscape that transforms between four places as you navigate (a Swiss Alpine valley, the canals of Bruges, Crater Lake and the Matterhorn above Zermatt), drawn entirely with data-visualisation marks.

Plain HTML, CSS and JavaScript. No build step and no dependencies.

## Run locally

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server
# then visit http://localhost:8000
```

## Deploy

The site is deployed on Vercel from the `main` branch of this repository. Vercel serves the repository root as static files; no configuration is needed. Pushing to `main` deploys.

## Updating content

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
art.js          continuous landscape background + transitions (decorative, canvas)
styles.css      design tokens, layout, typography
SPEC.md         specification — source of truth for behaviour and design
CLAUDE.md       context for Claude Code sessions
docs/design.md  visual identity, artwork, decisions, future directions
```

Colours, fonts and layout sizes are CSS custom properties at the top of `styles.css`. The artwork is documented in `docs/design.md`.
