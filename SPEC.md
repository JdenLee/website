# Personal Portfolio Website — Specification (V2)

This document is the source of truth for the website's intended design, behaviour and user experience. It describes *what* the site must accomplish; implementation choices are left to the developer unless stated. Visual identity details and design rationale are in `docs/design.md`.

**Status:** V2 implemented. V1 established layout and navigation. V2 added the typography, the Experiences list/detail redesign and the continuous computational landscapes background.

## 1. Overview

A minimal personal portfolio that represents the owner's background, experiences, projects and contact information. It should feel like a personal digital space — not a conventional scrolling portfolio, commercial landing page or dashboard.

The intended result balances three things:

- a professional personal portfolio,
- a minimalist editorial website,
- a subtle computational art piece.

**Design direction:** minimalistic, modern, understated and subtly computational. Its artistic identity comes from the meeting of nature, data science and machine learning ("computational naturalism").

Placeholder and mock content is used wherever real personal information has not been provided.

## 2. Core principles

- Minimal and understated; clean, intentional whitespace. Generous negative space; not every empty area needs filling.
- Consistent global layout across all pages; navigation clearly separated from content.
- Primary content horizontally centred in the viewport; the scenery frames it from both sides.
- Dark and light themes, both intentionally designed.
- Fixed overall layout; only content areas scroll.
- Minimalism through positioning, spacing and typography — not cards, borders or decorative containers.
- Calm, responsive, refined interactions that never draw attention to themselves.
- Personality comes from the artistic identity and attention to detail, not from the number of features.
- Placeholder content is easy to identify and replace.

## 3. Global layout

Four persistent areas:

1. Name / identity element (top-left).
2. Collapsible vertical navigation (left, vertically centred).
3. Main content area (horizontally centred).
4. Theme switch.

Plus a decorative background artwork layer behind everything (§9).

The overall site occupies the viewport and does not scroll as a page. The name, navigation and theme switch stay fixed. Content areas may scroll vertically (Experiences, Projects, experience detail), and scrolling them never moves the global layout. Navigating between pages changes only the main content.

## 4. Name and identity element

- The owner's name is shown in the top-left on every page, in both themes.
- It is part of the typography, not an oversized logo or conventional button. It is set slightly larger than the navigation, in IBM Plex Sans at medium weight.
- Clicking it toggles the navigation menu (show ⇄ hide). It does not navigate to Home. No separate hamburger button.
- Its position never changes with the menu state.

## 5. Primary navigation

- Exactly four items, in order: **Home, Experiences, Projects, Contact**.
- They are arranged vertically on the left, and the group is vertically centred in the viewport. The menu is not a dropdown under the name.
- Text-only and visually secondary. There is no sidebar container, and no icons, borders or backgrounds.
- The current page is identifiable. It is currently shown with full-contrast text and a short tick to the left.
- **Expanded:** all items visible; content readable and unobstructed.
- **Collapsed:** all items hidden and non-interactive (not focusable); the name remains interactive; the current page is unchanged.
- Toggling causes no significant movement of the main content. The navigation never overlaps content.
- The menu state is not reset when switching pages.
- Initial state: expanded. This is still open for revision.

## 6. Main content area

- The content container is horizontally centred relative to the viewport on wide screens (the nav column is mirrored on the right), and centred in the usable area on narrower screens. Text inside it stays left-aligned. It never overlaps the navigation. The artwork adapts to the centred content, not the other way round.
- The content has a readable, intentional width. It never extends into the navigation's area and stays clear of the viewport edges.
- The content holds a consistent horizontal position across pages and menu states.
- Home and Contact are vertically balanced in the viewport; Experiences and Projects start near the top and give their lists room.

## 7. Typography

- **IBM Plex Sans** (primary): the name, page headings, navigation, organisation and project names, body text and general content.
- **IBM Plex Mono** (selective): dates, entry numbers, metadata, secondary labels, and the computational and mathematical elements of the artwork.
- The typography should feel modern, refined, slightly technical and distinctive, without resembling a terminal or code editor.
- Text is slightly heavier than the regular weight for presence, but never heavy or bold. Hierarchy comes from size, weight, spacing and contrast.

## 8. Themes

- Dark and light themes, both fully functional. Dark is the default and uses the original charcoal background (`#161616`).
- Both are designed intentionally and are not inversions of each other. Each is neutral and understated: no neon, gradients, glows or futuristic effects.
- Both share the same layout, typography, hierarchy, spacing, behaviour and page structure.
- A visible, keyboard-accessible theme switch is available on every page. Switching:
  - updates every visible element consistently;
  - preserves the current page, the open experience and the menu state;
  - doesn't change the layout.
- The artwork keeps its subtlety and character in both themes.
- Readability, hierarchy and navigation clarity are consistent across themes.

> **Direction change (in progress):** the background is being replaced by four low-poly wireframe environments (see `CLAUDE.md` → *Artwork direction* and `docs/references/*.png`). They are wires only, sparse and art-directed, with faded natural wire colours, persistent 3D geometry, subtle looping vertex animation, and geometric morph transitions between any two pages that can be interrupted and redirected. Content stays centred. Requirements in §9 below about graphs, scatterplots, histograms, ASCII and doodles are **superseded**; §9 will be rewritten when the wireframe system is integrated.

## 9. Background — continuous computational landscapes

Visual reference: `docs/reference.png`. It is the primary benchmark for composition, line weight, density, colour and the transition storyboard.

**Approach: artwork first, computation second.** Scenes are rebuilt one at a time from traced photographs in standalone studies (`studio/`), and integrated only after approval. See `docs/design.md` → *Scene studio*. Major forms (silhouettes, rooflines, bridge, island, the Matterhorn) are deliberately designed (hand-placed geometry) and then expressed as computational primitives. Procedural generation adds only secondary texture. Each scene frames the centred content from both sides. The detail level is moderate: recognisable, graph-focused, slightly irregular, with selective detail and empty space; never photorealistic, dense wireframe or AI-polished. A small place caption sits bottom-left (e.g. "Home —— Alpine Valley").

The whole site sits inside one continuous computational environment. Each page is a different place and personal memory, and navigating transforms one place into the next. The foreground stays simple and professional; the background is where the artistic experimentation happens.

### 9.1 Shared identity

- **Built from computation.** Every place is built from computational structures: line graphs and data points, scatter, bars, histograms, distributions, contours, meshes, signals, matrices, dashed paths, sparse ASCII. They are used *purposefully* (ridges as line graphs, facades as bars and matrices, water as signals and mirrored data), never as random symbols sprinkled on top.
- **Detailed but calm.** Intricate enough to reward close looking: recognisable features, secondary structures, textures, reflections, density variation. The composition stays calm and the presentation understated.
- **Handcrafted feel.** Irregular linework, uneven sampling, stray points and asymmetry. Avoid simplified silhouettes, sine-wave mountains, mechanical uniformity, a polished AI-generated look, cyberpunk or dashboard aesthetics, neon and glow.
- **Colour.** Faded natural colours that stay clearly distinguishable (sage, dusty blue, lavender, ivory, muted gold, slate, moss, desaturated teal), with each place having its own character. The art must not be so faint that detail and colour disappear. Readability comes from composition, selective fading and negative space, not from fading the whole artwork.

### 9.2 Places

- **Home: Swiss Alpine valley.** Based on the owner's photograph. Jagged, overlapping ranges; rocky, layered slopes; snow; a deep central valley; contours; distribution clouds; meadow; a small figure. It is as rich and colourful as the other scenes.
- **Experiences: Bruges canal.** Recognisably Bruges, not a generic skyline:
  - narrow medieval houses with stepped and bell gables, detailed windows, the belfry;
  - a stone bridge, boats, distant spires;
  - canal reflections as a highlight.

  Opening or closing an experience does not reset the scene.
- **Projects: Crater Lake.** The volcanic caldera, sheer walls, an expansive calm deep-blue lake, Wizard Island, reflections and forested rims. It must not read as a generic mountain lake.
- **Contact: the Matterhorn above Zermatt.** An immediately recognisable Matterhorn silhouette (not a generic triangle) with detailed faces, ridges and snow. Below it, the small-scale village: chalets, a church tower, warm lights, meadow.

### 9.3 Transitions

- **Same material.** The four places are states of one system. On navigation the current scene computationally reorganises into the destination, following the reference storyboard (`docs/reference.png`): extract and abstract → computational morph (a ribbon of flowing curves, points and a histogram) → reconstruct → arrival. The background never blanks or restarts. Crossfades and image switching are not the mechanism.
- **Any pair.** Any page transitions directly to any other (all 12 directions), with no intermediate scenes.
- **Redirects.** Navigating mid-transition redirects smoothly from the current in-between state, without snapping, flashing or accumulating work. Browser back and forward behave the same way.
- **Feel.** Movement propagates through the composition (sweep, depth, vertex by vertex) with momentum and resolution. The navigation, name, theme toggle and content stay stable, and transitions never block or delay content.
- **Avoid:** explosive particles, generic dissolves, glitches, zooms, flashing, long loading-like sequences.

### 9.4 Ambient

Once settled, animate the data, not the illustration: ridge values, water signals and reflections, boat positions, lights and snow, cloud distributions. The motion is slow, temporally coherent and non-looping, and the scenery stays structurally stable. It is barely noticeable while reading. Not everything moves.

### 9.5 Integration, themes and accessibility

- The landscape fills the whole viewport with no container or edges, and blends into the page background.
- **Themes:** dark is faded computational art on a charcoal canvas; light is scientific sketches on paper. Both keep meaningful colour and visibility, and neither is an inversion of the other. Switching themes, even mid-transition, preserves the scene and its animation state.
- **Interaction:** the art never intercepts pointer input or affects scrolling, and adds no layout shift.
- **Responsiveness:** smaller screens get adapted density and composition, not removed artistry.
- **Reduced motion:** a still scene per page with instant switching.
- **Performance:** frame rate capped, paused when hidden, no accumulated work.

Construction details and the tuning guide live in `docs/design.md`.

## 10. Home page

A simplified professional profile, similar to the introduction on a LinkedIn profile. It is provisional and may be redesigned later.

Template fields (placeholders until real information is provided):

- full name;
- headline;
- university or organisation;
- field of study;
- location;
- About;
- Interests;
- Links (LinkedIn, GitHub, Resume).

The fields are grouped, centred, concise and fit in the viewport, organised by typography and spacing with no cards.

**Excluded:** hero illustrations, profile statistics, elaborate branding, and photos that weren't requested. The background artwork (§9) is the only decorative element.

## 11. Experiences page

### 11.1 List

A concise, minimal, interactive list that does not show every description at once. Each entry shows:

- a small numerical index (01, 02, …);
- the organisation;
- the role;
- the dates;
- the location, where applicable;
- a subtle indicator that the entry is clickable.

The entire entry is clickable and keyboard-accessible.

Entries are separated by thin, understated rules with generous spacing. There are no cards, heavy borders, containers, shadows or decorative UI. The list should feel like entries in a thoughtfully designed personal archive, not a dashboard.

### 11.2 Detail view

Selecting an entry reveals a dedicated detail view showing:

- the organisation, role, dates and location;
- the full description;
- responsibilities and contributions;
- relevant skills or subject areas, where applicable;
- associated links, where applicable.

It keeps the same visual identity and global structure, as a natural continuation of the list. There is a clear way back to the list. Returning restores the visitor's place in the list. Each experience has its own linkable URL.

### 11.3 Constraints

- The list and the detail view can scroll within the content area while the global layout stays fixed.
- Experience selection remains a simple clickable list. Do not add computational graphs, interactive networks, botanical navigation or complex selection mechanisms.
- The fictional mock experiences remain until real ones are provided. They are labelled as samples and never presented as real.

## 12. Projects page

- A simple vertical list of projects. Each entry shows the name, category, technologies or subjects, date, description, optional contributions, and example repository and demo links.
- The list shares the index numbering, hairline separators and typography of the Experiences list. Every entry's full content is shown on the page; there is no detail view in V2.
- No thumbnails, interactive previews, elaborate cards or case studies.
- The list scrolls within the content area. Fictional mock projects are labelled as samples.

## 13. Contact page

Placeholder templates for email, LinkedIn, GitHub and an additional link, grouped, centred and minimal. No real contact information is invented, and there is no contact form.

## 14. Shared page behaviour

When navigating between pages:

- the name and navigation stay in place;
- the theme and menu state are unchanged;
- the active navigation item updates;
- only the content changes;
- nothing overlaps the navigation;
- there are no unnecessary layout shifts.

Transitions, if any, are brief and understated.

## 15. Responsive layout

The desktop layout defines the intended relationship between the top-left name, the vertically centred navigation and the centred content.

On smaller screens:

- text remains readable;
- the navigation and theme switch remain accessible;
- content does not overlap or get clipped;
- the artwork recedes further so it never harms readability.

The current small-screen layout moves the navigation into a row beneath the name. A dedicated mobile design is still open.

## 16. Accessibility

- The name toggle, navigation, experience entries, back control and theme switch are all keyboard-accessible and have visible focus states.
- Text has sufficient contrast in both themes.
- The current page, the menu state and the open experience are understandable.
- Hidden navigation does not interfere with interaction.
- The artwork is hidden from assistive technology and ignores the pointer.
- Motion is reduced or removed when the visitor prefers reduced motion.

## 17. Placeholder content

- Personal information uses bracketed templates. Experiences and projects are fictional samples marked as such.
- Do not assume real achievements, affiliations or qualifications.
- All content lives in one place so it is easy to find and replace (see `README.md`).

## 18. Maintainability

- Content, reusable site elements and decorative artwork are kept clearly separate. The visual identity can evolve without touching content or navigation.
- Follow the existing conventions. Add new patterns or dependencies only when they bring meaningful benefit, and avoid over-engineering.
- Keep the documentation (`SPEC.md`, `CLAUDE.md`, `README.md`, `docs/design.md`) consistent with the implementation, and clearly distinguish implemented features from planned ones.

## 19. Out of scope (current version)

- Additional primary pages or sections.
- Background effects beyond the landscapes in §9.
- Particle effects, 3D, custom cursors, or complex or flashy page transitions.
- Card-heavy layouts, elaborate timelines, gradients or glow effects.
- Interactive artwork, per-entry visual identities, project demos, and project detail views.

Future possibilities are listed in `docs/design.md` → *Future directions*. They are exploratory, not requirements.

## 20. Decisions left open

- Initial navigation visibility.
- Theme preference persistence.
- Final mobile-specific layout.
- Exact palettes, sizes and spacing; these are refined as tokens in `styles.css`.
- Final personal information, experiences, projects and contact details.
- The future evolution of the artwork.

## 21. Acceptance criteria (V2)

1. The name is in the top-left on all pages, set in IBM Plex Sans and larger than the navigation, and clicking it toggles the navigation.
2. The navigation is vertical, centred on the left, never overlaps content, and toggling it causes no layout shift.
3. All four pages are reachable, the current page is identifiable, and the content is horizontally centred.
4. IBM Plex Sans and IBM Plex Mono load and are applied per §7.
5. The Experiences list shows an index, organisation, role, dates, location and a clickable indicator, separated by hairlines.
6. Opening an experience shows its detail view; visitors can return to the list; each experience is linkable.
7. Lists and detail views scroll inside the content area while the global layout stays fixed.
8. Each page shows its place (Alps, Bruges, Crater Lake, Matterhorn) in both themes, with visible colour and detail and readable foreground. Any page-to-page navigation transforms the current scene into the destination continuously, redirects are handled mid-transition, ambient motion animates the data, and reduced motion gets still scenes.
9. Both themes are intentionally designed, functional and readable.
10. Home, Projects and Contact keep their content and behaviour, restyled to the new typography.
11. The documentation matches the implementation.
